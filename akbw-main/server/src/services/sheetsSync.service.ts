import { prisma } from "../db/client.js";
import { loadFactoryRows, sheetPayload } from "./factoryExport.service.js";
import { customerSheetPayload, loadCustomerRows } from "./customerExport.service.js";

/**
 * Google Sheets: hamkorlar jadvali jonli yangilanadi (Apps Script web app — Google Cloud kerak emas).
 * Havola admin panelda (ega) kiritiladi va AppSetting da saqlanadi. Pasport niqoblangan holda ketadi.
 */
const KEY = "sheets_webapp_url";
export const isSheetsUrl = (u: unknown): u is string =>
    typeof u === "string" && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u.trim());

export async function getSheetsUrl(): Promise<string | null> {
    const s = await prisma.appSetting.findUnique({ where: { key: KEY } });
    return s?.value || null;
}
export async function setSheetsUrl(url: string | null) {
    if (!url) await prisma.appSetting.deleteMany({ where: { key: KEY } });
    else await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: url }, update: { value: url } });
}

/** Jadvalga yuborish; natija: nechta qator yoki xato matni */
async function post(url: string, body: unknown): Promise<{ ok: boolean; count?: number; error?: string }> {
    try {
        const r = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            redirect: "follow",
            signal: AbortSignal.timeout(20000),
        });
        const text = await r.text();
        try {
            const j = JSON.parse(text);
            return j?.ok ? { ok: true, count: j.count } : { ok: false, error: j?.error || "Jadval xato qaytardi" };
        } catch {
            return { ok: false, error: r.ok ? "Jadval javobi tushunarsiz — Apps Script kodi va «Who has access: Anyone» ni tekshiring" : `HTTP ${r.status}` };
        }
    } catch (e: any) {
        return { ok: false, error: e?.name === "TimeoutError" ? "Jadval javob bermadi" : String(e?.message ?? e) };
    }
}

/** Hamma hamkorlar va mijozlarni yuborish (admin «Hammasini yuborish» tugmasi, ulaşda) */
export async function syncAllToSheet(url?: string) {
    const u = url ?? (await getSheetsUrl());
    if (!u) return { ok: false, error: "Google Sheets havolasi kiritilmagan" };
    const f = await post(u, sheetPayload(await loadFactoryRows()));
    if (!f.ok) return f;
    const c = await post(u, customerSheetPayload(await loadCustomerRows()));
    if (!c.ok) return { ok: false, error: `Mijozlar: ${c.error}` };
    return { ok: true, count: (f.count ?? 0) + (c.count ?? 0) };
}

/** Bitta mijoz o'zgarganda (röyxat, profil, buyurtma) — fonda */
export function syncCustomerToSheet(id: string | null | undefined) {
    if (!id) return;
    void (async () => {
        const u = await getSheetsUrl();
        if (!u) return;
        const rows = await loadCustomerRows({ id });
        if (rows.length) await post(u, customerSheetPayload(rows));
    })().catch(() => {});
}

/** Bitta hamkor o'zgarganda — fonda, xato bo'lsa jim (asosiy amalni to'xtatmaydi) */
export function syncFactoryToSheet(id: number) {
    void (async () => {
        const u = await getSheetsUrl();
        if (!u) return;
        const rows = await loadFactoryRows({ id });
        if (rows.length) await post(u, sheetPayload(rows));
    })().catch(() => {});
}

/** Buyurtma raqami orqali mijozni yangilash (tölov / holat özgarganda) */
export function syncCustomerByOrder(orderId: number) {
    void prisma.orders
        .findUnique({ where: { id: orderId }, select: { user_id: true } })
        .then((o) => syncCustomerToSheet(o?.user_id))
        .catch(() => {});
}
