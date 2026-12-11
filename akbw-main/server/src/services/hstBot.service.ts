import crypto from "crypto";
import { prisma } from "../db/client.js";

/**
 * HST bot («Xabarchi»): brend kabinetdagi link orqali Telegram'ini ulaydi,
 * yangi buyurtma va boshqa xabarlar ham kabinetga, ham botga keladi.
 * Bot tokeni — TELEGRAM_BOT_TOKEN (akbw-bot konteyneri bilan bir xil).
 */

let cachedUsername: { value: string | null; at: number } | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Telegram Bot API so'rovi, qayta urinish bilan. Server Telegramga ba'zan bir lahza ulana olmaydi
 * (ETIMEDOUT) — shunda 3 martagacha qayta uriniladi (1 s, 3 s kutib). 429 bo'lsa Telegram aytgan
 * vaqtcha kutiladi, 5xx da qayta uriniladi. Boshqa javoblar (masalan, 403 — foydalanuvchi botni
 * bloklagan) qayta urinilmaydi, javob o'zi qaytariladi.
 */
async function tgCall(method: string, body?: unknown): Promise<any> {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new Error("TELEGRAM_BOT_TOKEN yo'q");
    const delays = [1000, 3000, 6000];
    let lastErr: any;
    for (let attempt = 0; attempt <= delays.length; attempt++) {
        try {
            const init: RequestInit = body
                ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) }
                : { signal: AbortSignal.timeout(10000) };
            const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, init);
            const j: any = await r.json().catch(() => ({}));
            if (r.status === 429 || r.status >= 500) {
                lastErr = new Error(j?.description || `HTTP ${r.status}`);
                if (attempt < delays.length) {
                    const wait = r.status === 429 ? Math.min((j?.parameters?.retry_after ?? 1) * 1000, 30000) : (delays[attempt] ?? 1000);
                    await sleep(wait);
                    continue;
                }
                return j;
            }
            return j;
        } catch (e: any) {
            lastErr = e; // tarmoq xatosi — qayta urinamiz
            if (attempt < delays.length) await sleep(delays[attempt] ?? 1000);
        }
    }
    throw lastErr;
}

/** Bot @username — Telegram getMe dan (1 soat kesh). Token o'zgarsa (yangi bot) o'zi yangilanadi. */
export async function getBotUsername(): Promise<string | null> {
    if (cachedUsername && Date.now() - cachedUsername.at < 60 * 60 * 1000) return cachedUsername.value;
    if (!process.env.TELEGRAM_BOT_TOKEN) return null;
    try {
        const j: any = await tgCall("getMe");
        const value = j?.ok ? String(j.result.username) : null;
        cachedUsername = { value, at: Date.now() };
        return value;
    } catch {
        return cachedUsername?.value ?? null;
    }
}

/** Ulanish kodi: AKBW-XXXXXXXXXX (chalkash belgilarsiz). Eski HST-… kodlar ham qabul qilinadi */
export function newLinkCode(): string {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.randomBytes(10);
    let s = "";
    for (const b of bytes) s += alphabet[b % alphabet.length];
    return `AKBW-${s}`;
}

/** Matndan (link yoki kodning o'zi) kodni ajratib oladi */
export function extractLinkCode(text: string): string | null {
    const m = String(text ?? "").toUpperCase().match(/(?:AKBW|HST)-[A-Z0-9]{10}/);
    return m ? m[0] : null;
}

export async function ensureLinkCode(factoryId: number): Promise<string> {
    const f = await prisma.factories.findUnique({ where: { id: factoryId }, select: { tg_link_code: true } });
    // eski «HST-…» kod — kabinet ochilganda yangi «AKBW-…» kodga almashadi (ulanganlar uzilmaydi)
    if (f?.tg_link_code && !f.tg_link_code.startsWith("HST-")) return f.tg_link_code;
    for (let i = 0; i < 5; i++) {
        try {
            const code = newLinkCode();
            await prisma.factories.update({ where: { id: factoryId }, data: { tg_link_code: code } });
            return code;
        } catch {
            // juda kam ehtimol: kod takrorlandi — qayta urinamiz
        }
    }
    throw new Error("Link kodini yaratib bo'lmadi");
}

export const botLink = (username: string | null, code: string) =>
    username ? `https://t.me/${username}?start=${code}` : code;

/** Kabinetga xabar (qo'ng'iroqcha) */
export async function addFactoryNotification(
    factoryId: number,
    n: { type: string; title: string; body: string; link?: string | null },
) {
    try {
        await prisma.factoryNotifications.create({
            data: { factory_id: factoryId, type: n.type, title: n.title, body: n.body, link: n.link ?? null },
        });
    } catch (e: any) {
        console.error("Kabinet xabarini saqlab bo'lmadi:", e?.message);
    }
}

/** Brendning ulangan barcha Telegram'lariga xabar */
export async function sendToFactoryTelegram(factoryId: number, text: string, replyMarkup?: unknown, parseMode?: "HTML") {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return;
    const workers = await prisma.workers.findMany({ where: { factory_id: factoryId }, select: { tg_id: true } });
    // hammasiga bir vaqtda: bitta akkaunt sekin javob bersa, boshqalar kutmaydi
    await Promise.allSettled(
        workers
            .filter((w) => w.tg_id)
            .map(async (w) => {
                try {
                    const j: any = await tgCall("sendMessage", {
                        chat_id: w.tg_id, text, reply_markup: replyMarkup, parse_mode: parseMode,
                    });
                    if (!j?.ok) console.error(`HST bot xabari ketmadi (${w.tg_id}):`, j?.description);
                } catch (e: any) {
                    console.error(`HST bot xabari ketmadi (${w.tg_id}):`, e?.message);
                }
            }),
    );
}
