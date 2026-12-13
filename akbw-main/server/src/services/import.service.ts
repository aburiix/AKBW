import Anthropic from "@anthropic-ai/sdk";
import { pushNewProduct } from "./push.service.js";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { prisma } from "../db/client.js";
import { toNewLatin } from "./channel.service.js";
import { hasCjk, stripSourcePrice } from "../utils/productText.util.js";
import { resolveAudience } from "./audience.service.js";
import { computeTier } from "./priceTier.service.js";

/**
 * Xitoy saytlaridan (1688, Taobao, Pinduoduo…) mahsulot import qilish:
 *  1) narx: asl narx × kurs + kargo, + ustama, yuqoriga yaxlitlanadi (so'mda);
 *  2) rasmlar o'z serverimizga ko'chiriladi (manba sayt rasmni o'chirsa ham saqlanib qoladi);
 *  3) AI nom va tavsifni AKBW uslubida uz/ru/en tillarida yozadi, o'lcham va rangni aniqlaydi;
 *  4) mahsulot QORALAMA (DRAFT) bo'lib saqlanadi — admin tekshirib chop etadi.
 */

export class ImportError extends Error {
    constructor(message: string, public code = 400) {
        super(message);
    }
}

// ───────────────────────── Sozlamalar ─────────────────────────

export async function getImportSettings() {
    return prisma.importSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
}

export type ImportSettingsInput = Partial<{
    cny_rate: number;
    usd_rate: number;
    cargo_per_kg: number;
    default_weight: number;
    markup_percent: number;
    round_to: number;
    max_images: number;
    ai_enabled: boolean;
    style_notes: string;
}>;

export async function updateImportSettings(input: ImportSettingsInput) {
    return prisma.importSettings.upsert({ where: { id: 1 }, create: { id: 1, ...input }, update: input });
}

export const aiAvailable = () => Boolean(process.env.ANTHROPIC_API_KEY);

// ───────────────────────── Narx ─────────────────────────

export type Currency = "CNY" | "USD" | "UZS";

/** Matndan narx va valyutani ajratadi: "¥89.50", "89-129元", "$12", "150 000 so'm" */
export function parseSourcePrice(raw: string | number): { amount: number; currency: Currency } | null {
    if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? { amount: raw, currency: "CNY" } : null;
    const text = String(raw ?? "").trim();
    if (!text) return null;
    const currency: Currency = /\$|usd/i.test(text)
        ? "USD"
        : /so['’ʻ`]?m|сум|сўм|uzs/i.test(text)
          ? "UZS"
          : "CNY";
    // oraliq bo'lsa ("89-129") — eng kichigi (asosiy variant narxi)
    const nums = (text.replace(/(\d)[\s ](?=\d{3}\b)/g, "$1").match(/\d+(?:[.,]\d+)?/g) ?? [])
        .map((n) => Number(n.replace(",", ".")))
        .filter((n) => Number.isFinite(n) && n > 0);
    if (!nums.length) return null;
    return { amount: Math.min(...nums), currency };
}

type Settings = Awaited<ReturnType<typeof getImportSettings>>;

/** Yakuniy so'mdagi narx va hisob tafsiloti (admin ko'rishi uchun) */
export function computePrice(src: { amount: number; currency: Currency }, weightKg: number | null, s: Settings) {
    const rate = src.currency === "CNY" ? s.cny_rate : src.currency === "USD" ? s.usd_rate : 1;
    const base = src.amount * rate;
    const weight = weightKg && weightKg > 0 ? weightKg : s.default_weight;
    const cargo = src.currency === "UZS" ? 0 : Math.round(weight * s.cargo_per_kg);
    const withMarkup = (base + cargo) * (1 + s.markup_percent / 100);
    const step = Math.max(1, s.round_to);
    const price = Math.ceil(withMarkup / step) * step;
    return {
        price,
        breakdown: {
            source: `${src.amount} ${src.currency}`,
            rate,
            base: Math.round(base),
            weight_kg: weight,
            cargo,
            markup_percent: s.markup_percent,
            price,
        },
    };
}

// ───────────────────────── Rasmlar ─────────────────────────

const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

/** Ichki tarmoq manzillariga so'rov yuborilmasin (SSRF himoyasi) */
export async function assertPublicUrl(raw: string, what: "rasm" | "sayt" = "rasm"): Promise<URL> {
    let u: URL;
    try {
        u = new URL(raw);
    } catch {
        throw new ImportError(what === "sayt" ? "Havola noto'g'ri" : "Rasm havolasi noto'g'ri");
    }
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new ImportError(`${what === "sayt" ? "Havola" : "Rasm havolasi"} http(s) bo'lishi kerak`);
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const addrs = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
    if (!addrs.length)
        throw new ImportError(
            what === "sayt"
                ? `Server bu saytga ulana olmadi (${host}). 1688/Taobao kabi saytlar uchun Chrome kengaytmasidan foydalaning.`
                : `Rasm serveri topilmadi: ${host}`,
            422,
        );
    for (const a of addrs) {
        if (isIP(a) === 4 && PRIVATE_V4.some((r) => r.test(a))) throw new ImportError("Ichki tarmoq manzili taqiqlangan");
        if (isIP(a) === 6 && (/^(::1|fc|fd|fe80)/i.test(a) || a === "::")) throw new ImportError("Ichki tarmoq manzili taqiqlangan");
    }
    return u;
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

/** Rasmni yuklab, /uploads/import/ ga saqlaydi; ommaviy URL qaytaradi */
async function storeImage(src: string, referer: string | undefined, publicBase: string): Promise<string> {
    const url = await assertPublicUrl(src.startsWith("//") ? `https:${src}` : src);
    const res = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(25000),
        headers: {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36",
            Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
            ...(referer ? { Referer: referer } : {}),
        },
    }).catch(() => null);
    if (!res || !res.ok) throw new ImportError(`Rasmni yuklab bo'lmadi (${res?.status ?? "tarmoq"})`);
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    const ext = EXT[type];
    if (!ext) throw new ImportError(`Rasm turi qo'llanmaydi: ${type || "noma'lum"}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_BYTES) throw new ImportError("Rasm juda katta (12 MB dan oshiq)");
    if (buf.length < 2048) throw new ImportError("Rasm juda kichik (ikonka bo'lishi mumkin)");
    const dir = path.resolve("uploads", "import");
    await mkdir(dir, { recursive: true });
    const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    await writeFile(path.join(dir, name), buf);
    return `${publicBase}/uploads/import/${name}`;
}

async function storeImages(urls: string[], referer: string | undefined, publicBase: string, max: number) {
    const uniq = [...new Set(urls.map((u) => u.trim()).filter(Boolean))].slice(0, Math.max(1, max));
    const saved: string[] = [];
    const failed: string[] = [];
    // ketma-ket — manba saytni bosmaslik uchun
    for (const u of uniq) {
        try {
            saved.push(await storeImage(u, referer, publicBase));
        } catch (e) {
            failed.push(e instanceof Error ? e.message : String(e));
        }
    }
    return { saved, failed };
}

// ───────────────────────── AI ─────────────────────────

export type AiProduct = {
    uz: { name: string; description: string };
    ru: { name: string; description: string };
    en: { name: string; description: string };
    sizes: string[];
    /** rasm va variantlarga qarab — faqat bazadagi standart ranglardan; note — variant izohi */
    colors: { base: string; note: string }[];
    /** bazadagi ichki kategoriya id (0 — aniqlab bo'lmadi) */
    category_id: number;
    weight_kg: number | null;
    notes: string;
};

/** AI tanlashi mumkin bo'lgan qiymatlar: bazadagi kategoriyalar va ranglar + ko'rish uchun rasmlar */
export type AiContext = {
    categories: { id: number; path: string }[];
    colors: string[];
    images: string[];
};

const LANG_BLOCK = {
    type: "object",
    properties: { name: { type: "string" }, description: { type: "string" } },
    required: ["name", "description"],
    additionalProperties: false,
} as const;

/** Javob shakli: kategoriya va rang faqat bazadagi ro'yxatdan (enum) — AI o'ylab topa olmaydi */
function aiSchema(ctx: AiContext) {
    return {
        type: "object",
        properties: {
            uz: LANG_BLOCK,
            ru: LANG_BLOCK,
            en: LANG_BLOCK,
            sizes: { type: "array", items: { type: "string" } },
            colors: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        base: ctx.colors.length ? { type: "string", enum: ctx.colors } : { type: "string" },
                        note: { type: "string" },
                    },
                    required: ["base", "note"],
                    additionalProperties: false,
                },
            },
            category_id: { type: "integer", enum: [0, ...ctx.categories.map((c) => c.id)] },
            weight_kg: { type: ["number", "null"] },
            notes: { type: "string" },
        },
        required: ["uz", "ru", "en", "sizes", "colors", "category_id", "weight_kg", "notes"],
        additionalProperties: false,
    };
}

const SYSTEM = `Siz AKBW onlayn kiyim do'koni uchun mahsulot kartochkalarini tayyorlaysiz. Mahsulotlar Xitoy saytlaridan (1688, Taobao, Pinduoduo) olinadi va O'zbekistonda sotiladi.

Sizga manba sahifadan olingan xom ma'lumot beriladi (ko'pincha xitoycha, reklama so'zlari va SEO kalit so'zlari bilan to'la). Vazifa:
- name: qisqa, aniq nom (2–6 so'z), turi va asosiy xususiyati. Reklama so'zlari, do'kon nomi, "2024 yangi", "issiq sotuv", emoji yo'q.
- description: 2–4 gap: mato/material, fason, mavsum, qanday kiyiladi. Faqat manbada bor ma'lumot; o'ylab topmang. Narx, yetkazish, do'kon haqida yozmang.
- Uch tilda: uz — o'zbek lotin (standart yozuv: o', g', sh, ch — tizim keyin yangi alifboga o'zi o'giradi), ru — rus, en — ingliz.
- sizes: o'lchamlar standart ko'rinishda: S, M, L, XL, 2XL… yoki raqamli (40, 42…). Bo'lmasa — bo'sh ro'yxat.
- colors: ranglar o'zbekcha bitta-ikki so'z bilan (qora, oq, kulrang, bej, to'q ko'k…). Bo'lmasa — bo'sh.
- weight_kg: manbada og'irlik bo'lsa kg da, bo'lmasa null.
- Rasmlarga diqqat bilan qarang: mahsulot aslida nima ekanini (jinsi shim, köylak, krossovka…) va rangini rasmdan aniqlang — sarlavha ba'zan noto'g'ri yoki reklama bilan to'la bo'ladi.
- category_id: berilgan kategoriyalar ro'yxatidan eng mos BITTASINI tanlang (jins/yosh + mahsulot turi). Ishonchingiz komil bo'lmasa — 0.
- colors: har bir rang varianti uchun bittadan (variantlar ro'yxati bo'lsa — shu tartibda, bo'lmasa rasmdagi rang). base — faqat ruxsat etilgan ranglardan eng yaqini. note — shu variantni boshqasidan ajratadigan qisqa izoh o'zbekcha (masalan "baxmalli", "yupqa"), farq bo'lmasa bo'sh.
- O'zbekcha matnlar YANGI alifboda: ö ğ ş ç (o' → ö, g' → ğ, sh → ş, ch → ç).
- notes: admin uchun qisqa izoh o'zbekcha (masalan "o'lcham jadvali rasmda — tekshiring"), bo'lmasa bo'sh.`;

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

export async function aiRewrite(
    raw: { title: string; description: string; sku_text?: string | undefined; url?: string | undefined },
    styleNotes: string,
    ctx: AiContext,
): Promise<AiProduct> {
    const input = [
        ctx.categories.length ? `Kategoriyalar (id: yo'l):\n${ctx.categories.map((c) => `${c.id}: ${c.path}`).join("\n")}\n` : "",
        ctx.colors.length ? `Ruxsat etilgan ranglar: ${ctx.colors.join(", ")}\n` : "",
        `Manba: ${raw.url ?? "-"}`,
        `Sarlavha: ${raw.title}`,
        raw.description ? `Tavsif: ${raw.description.slice(0, 6000)}` : "",
        raw.sku_text ? `Variantlar (rang/o'lcham): ${raw.sku_text.slice(0, 2000)}` : "",
        styleNotes.trim() ? `\nQo'shimcha uslub ko'rsatmasi: ${styleNotes.trim()}` : "",
    ]
        .filter(Boolean)
        .join("\n");

    let msg;
    try {
        msg = await getClient().beta.messages.parse({
            model: process.env.IMPORT_MODEL || "claude-opus-5-5",
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low", format: betaJSONSchemaOutputFormat(aiSchema(ctx) as any) },
            system: SYSTEM,
            messages: [
                {
                    role: "user",
                    content: [
                        // AI mahsulotni rasmdan taniydi (bizning serverdagi nusxalar — manba sayt bloklasa ham ochiladi)
                        ...ctx.images.slice(0, 3).map((url) => ({ type: "image" as const, source: { type: "url" as const, url } })),
                        { type: "text" as const, text: input },
                    ],
                },
            ],
        });
    } catch (e) {
        if (e instanceof Anthropic.AuthenticationError) throw new ImportError("AI kaliti noto'g'ri (ANTHROPIC_API_KEY)", 503);
        if (e instanceof Anthropic.RateLimitError) throw new ImportError("AI cheklovi: birozdan keyin qayta urinib ko'ring", 429);
        if (e instanceof Anthropic.APIError) throw new ImportError(`AI xatosi (${e.status})`, 502);
        throw new ImportError("AI bilan bog'lanib bo'lmadi", 502);
    }
    if (msg.stop_reason === "refusal") throw new ImportError("AI bu matnni qayta ishlashdan bosh tortdi", 422);
    if (!msg.parsed_output) throw new ImportError("AI javobini o'qib bo'lmadi", 502);
    const out = msg.parsed_output as AiProduct;
    // o'zbekcha — yangi alifboga (AI unutib qo'ysa ham)
    out.uz = { name: toNewLatin(out.uz.name), description: toNewLatin(out.uz.description) };
    out.colors = out.colors.map((c) => ({ base: c.base, note: toNewLatin(c.note ?? "") }));
    out.notes = toNewLatin(out.notes ?? "");
    return out;
}

// ───────────────────────── Katalog moslash ─────────────────────────

const norm = (s: string) =>
    s
        .toLowerCase()
        .replace(/[ʻ‘’`']/g, "'")
        .replace(/ö/g, "o'")
        .replace(/ğ/g, "g'")
        .replace(/ş/g, "sh")
        .replace(/ç/g, "ch")
        .replace(/\s+/g, " ")
        .trim();

// ───────────────────── Variantlar (1688 dan) ─────────────────────

/** Asosiy rang nomlari: inglizcha / xitoycha → o'zbekcha (sayt rangli doirachani shu nom bo'yicha chizadi) */
const COLOR_UZ: [RegExp, string][] = [
    // nomlar bazadagi standart ranglar bilan bir xil (yangi alifbo)
    [/multi ?colou?r|rainbow|彩色|多色/i, "Köp rangli"],
    [/silver|银/i, "Kumuşrang"],
    [/gold|金/i, "Tilla rang"],
    [/light ?blue|sky ?blue|baby ?blue|浅蓝|天蓝|淡蓝/i, "Oç kök"],
    [/navy|dark ?blue|深蓝|藏青|藏蓝/i, "Töq kök"],
    [/blue|蓝/i, "Kök"],
    [/black|黑/i, "Qora"],
    [/off[- ]?white|cream|ivory|米白|奶白/i, "Qaymoq"],
    [/white|白/i, "Oq"],
    [/dark ?gr[ae]y|charcoal|深灰/i, "Töq kulrang"],
    [/gr[ae]y|灰/i, "Kulrang"],
    [/khaki|卡其/i, "Xaki"],
    [/beige|apricot|camel|米色|杏/i, "Bej"],
    [/brown|coffee|chocolate|咖啡|棕|褐/i, "Jigarrang"],
    [/wine|burgundy|maroon|酒红|枣红/i, "Bordo"],
    [/pink|rose|粉/i, "Puşti"],
    [/red|红/i, "Qizil"],
    [/olive|army ?green|军绿/i, "Zaytun"],
    [/green|绿/i, "Yaşil"],
    [/yellow|黄/i, "Sariq"],
    [/purple|violet|lavender|紫/i, "Binafşa"],
    [/orange|橙|橘/i, "Töq sariq"],
];

/** "Light blue [fleece style]" → "Och ko'k (fleece style)"; noma'lum rang — asl nomi */
export function colorNameUz(raw: string): string {
    const text = raw.trim();
    const qual = /[\[(（【]([^\])）】]+)[\])）】]/.exec(text)?.[1]?.trim();
    const base = text.replace(/[\[(（【][^\])）】]*[\])）】]/g, "").trim();
    const uz = COLOR_UZ.find(([re]) => re.test(base))?.[1];
    const name = uz ?? (base || text);
    return (qual ? `${name} (${qual})` : name).slice(0, 60);
}

/** O'lchamni yagona ko'rinishga: "Xl" → "XL", "2xl" → "2XL", "均码" → "Yagona o'lcham" */
export function sizeName(raw: string): string {
    const t = raw.trim();
    if (/均码|free ?size|one ?size/i.test(t)) return "Yagona ölçam";
    const m = /^(\d?)(x{0,5})(s|m|l)$/i.exec(t.replace(/\s+/g, ""));
    if (m) {
        const [, digit = "", xs = "", base = ""] = m;
        // XXL → 2XL, XXXL → 3XL (bazadagi standart ko'rinish); XXS / XS o'zgarmaydi
        if (base.toUpperCase() === "L" && !digit && xs.length >= 2) return `${xs.length}XL`;
        return `${digit}${xs.toUpperCase()}${base.toUpperCase()}`;
    }
    return t.toUpperCase().slice(0, 30);
}

/** sku_text ("Color: a, b\nSize: S, M") dan rang va o'lcham ro'yxatlari */
export function parseSkuText(text: string | undefined): { colors: string[]; sizes: string[] } {
    const colors: string[] = [];
    const sizes: string[] = [];
    for (const line of String(text ?? "").split(/\n+/)) {
        const i = line.indexOf(":");
        if (i < 0) continue;
        const key = line.slice(0, i);
        const vals = line
            .slice(i + 1)
            .split(/[,，]/)
            .map((v) => v.trim())
            .filter(Boolean);
        if (/colou?r|颜色|色/i.test(key)) colors.push(...vals);
        else if (/size|尺码|尺寸|码/i.test(key)) sizes.push(...vals);
    }
    return { colors: [...new Set(colors)].slice(0, 30), sizes: [...new Set(sizes)].slice(0, 30) };
}

/** Nomlar bo'yicha katalogdan topadi, yo'q bo'lsa yaratadi (uz/ru/en bir xil nom bilan) */
async function ensureCatalog(kind: "sizes" | "colors", names: string[]): Promise<number[]> {
    const wanted = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    if (!wanted.length) return [];
    const rows =
        kind === "sizes"
            ? await prisma.sizes.findMany({ include: { translations: true } })
            : await prisma.colors.findMany({ include: { translations: true } });
    const ids: number[] = [];
    for (const name of wanted) {
        const found = rows.find((r) => r.translations.some((t) => norm(t.name) === norm(name)));
        if (found) {
            ids.push(found.id);
            continue;
        }
        const translations = { create: ["uz", "ru", "en"].map((lang) => ({ lang, name })) };
        const created =
            kind === "sizes"
                ? await prisma.sizes.create({ data: { translations }, include: { translations: true } })
                : await prisma.colors.create({ data: { translations }, include: { translations: true } });
        rows.push(created as any);
        ids.push(created.id);
    }
    return [...new Set(ids)];
}

// ───────────────────────── Import ─────────────────────────

export type ImportInput = {
    url: string;
    title: string;
    description?: string;
    price: string | number;
    images: string[];
    sku_text?: string;
    weight_kg?: number | null;
    categories?: number[];
    sizes?: number[];
    colors?: number[];
};

/** AI uchun: bazadagi ichki (bargli) kategoriyalar yo'li bilan va standart ranglar (uz) */
async function aiContext(images: string[]): Promise<AiContext> {
    const [cats, colors] = await Promise.all([
        prisma.categories.findMany({
            include: { translations: true, children: { select: { id: true } }, parent: { include: { translations: true } } },
        }),
        prisma.colors.findMany({ include: { translations: true } }),
    ]);
    const uz = (t: { lang: string; name: string }[]) => t.find((x) => x.lang === "uz")?.name ?? t[0]?.name ?? "";
    const categories = cats
        .filter((c) => c.children.length === 0)
        .map((c) => ({ id: c.id, path: [c.parent ? uz(c.parent.translations) : "", uz(c.translations)].filter(Boolean).join(" → ") }))
        .filter((c) => c.path);
    // izohli ranglar ("Oç kök (baxmalli)") emas — faqat asosiy standart ranglar
    const colorNames = [...new Set(colors.map((c) => uz(c.translations)).filter((n) => n && !/[(（]/.test(n)))];
    return { categories, colors: colorNames, images };
}

export async function importProduct(input: ImportInput, publicBase: string) {
    const s = await getImportSettings();
    const title = String(input.title ?? "").trim();
    if (!title) throw new ImportError("Mahsulot nomi topilmadi");

    // bir manba ikki marta qo'shilmasin
    const url = String(input.url ?? "").trim();
    if (url) {
        const dup = await prisma.products.findFirst({ where: { actual_product_link: url }, select: { id: true, status: true } });
        if (dup) throw new ImportError(`Bu mahsulot allaqachon qo'shilgan (#${dup.id}${dup.status === "DRAFT" ? ", qoralama" : ""})`, 409);
    }

    const src = parseSourcePrice(input.price);
    if (!src) throw new ImportError("Narx topilmadi — sahifadan narxni tanlang");

    // Rasmlar avval serverga — AI ularni ko'rib mahsulotni taniydi
    const { saved: images, failed: imageErrors } = await storeImages(input.images ?? [], url || undefined, publicBase, s.max_images);
    if (!images.length) throw new ImportError(`Birorta rasm saqlanmadi${imageErrors[0] ? `: ${imageErrors[0]}` : ""}`);

    // AI (kalit bo'lsa va yoqilgan bo'lsa): matn + rasmdan kategoriya va rang; bo'lmasa — asl matn
    let ai: AiProduct | null = null;
    let aiError: string | null = null;
    let leafCats: { id: number; path: string }[] = [];
    if (s.ai_enabled && aiAvailable()) {
        try {
            const ctx = await aiContext(images);
            leafCats = ctx.categories;
            ai = await aiRewrite({ title, description: input.description ?? "", sku_text: input.sku_text, url }, s.style_notes, ctx);
        } catch (e) {
            aiError = e instanceof Error ? e.message : String(e);
        }
    }

    const weight = input.weight_kg ?? ai?.weight_kg ?? null;
    const { price, breakdown } = computePrice(src, weight, s);

    // O'lchamlar — sahifadan (1688 variantlari), bo'lmasa AI; ranglar — AI rasmdan, bo'lmasa variant nomlaridan.
    // Admin kengaytmada qo'lda tanlagan bo'lsa — o'sha ustun. Katalogda yo'q bo'lsa yaratiladi.
    const sku = parseSkuText(input.sku_text);
    const sizeNames = (sku.sizes.length ? sku.sizes : ai?.sizes ?? []).map(sizeName);
    const colorNames = ai?.colors.length
        ? ai.colors.map((c) => (c.note.trim() ? `${c.base} (${c.note.trim()})` : c.base))
        : sku.colors.map(colorNameUz);
    const sizeIds = input.sizes?.length ? input.sizes : await ensureCatalog("sizes", sizeNames);
    const colorIds = input.colors?.length ? input.colors : await ensureCatalog("colors", colorNames);
    const aiCategory = ai && ai.category_id > 0 ? leafCats.find((c) => c.id === ai!.category_id) : undefined;
    const categoryIds = input.categories?.length ? input.categories : aiCategory ? [aiCategory.id] : [];

    const desc = String(input.description ?? "").trim();
    const translations = ai
        ? (["uz", "ru", "en"] as const).map((lang) => ({ lang, name: ai![lang].name, description: ai![lang].description }))
        // AI'siz: manba narxi (¥) tavsifga yozilmaydi — u faqat AI uchun kontekst
        : [{ lang: "uz", name: title.slice(0, 200), description: stripSourcePrice(desc).slice(0, 2000) || title.slice(0, 200) }];

    // kim uchun — kategoriyadan (admin tasdiqlashda tekshiradi)
    const audience = await resolveAudience(categoryIds, {});
    const product = await prisma.products.create({
        data: {
            status: "DRAFT",
            gender: audience.gender,
            age_groups: audience.age_groups,
            price_tier: await computeTier(price, categoryIds),
            price,
            source_price: src.amount,
            source_currency: src.currency,
            product_images: images,
            actual_product_link: url,
            type: "SELF",
            weight: weight ?? s.default_weight,
            volume_x: 30,
            volume_y: 25,
            volume_z: 5,
            ...(categoryIds.length ? { categories: { connect: categoryIds.map((id) => ({ id })) } } : {}),
            ...(sizeIds.length ? { sizes: { connect: sizeIds.map((id) => ({ id })) } } : {}),
            ...(colorIds.length ? { colors: { connect: colorIds.map((id) => ({ id })) } } : {}),
            translations: { create: translations },
        },
        select: { id: true },
    });

    // admin uchun ogohlantirishlar: nimani qo'lda tekshirish kerak
    const warnings: string[] = [];
    if (!s.ai_enabled) warnings.push("AI o'chirilgan — matn asl holida");
    else if (!aiAvailable()) warnings.push("AI kaliti yo'q — matn asl holida (tarjima qilinmadi)");
    if (aiError) warnings.push(`AI ishlamadi: ${aiError}`);
    if (imageErrors.length) warnings.push(`${imageErrors.length} ta rasm saqlanmadi`);
    if (!sizeIds.length) warnings.push("O'lcham tanlanmagan");
    if (!colorIds.length) warnings.push("Rang tanlanmagan");
    if (!categoryIds.length) warnings.push("Kategoriya tanlanmagan");
    else if (!input.categories?.length && aiCategory) warnings.push(`Kategoriyani AI tanladi: ${aiCategory.path} — tekshiring`);
    if (ai?.notes) warnings.push(ai.notes);

    return { id: product.id, status: "DRAFT" as const, price, breakdown, images: images.length, name: translations[0]!.name, warnings };
}

/** Qoralamani chop etish: majburiy maydonlar to'liqligini tekshiradi */
export async function publishDraft(id: number) {
    const p = await prisma.products.findUnique({
        where: { id },
        include: { categories: { select: { id: true } }, sizes: { select: { id: true } }, colors: { select: { id: true } }, translations: true },
    });
    if (!p) throw new ImportError("Mahsulot topilmadi", 404);
    if (p.status === "PUBLISHED") return { id, already: true };
    // Verifikatsiya: brend komissiya shartnomasini imzolamaguncha sotuvga chiqmaydi
    if (p.factory_id) {
        const f = await prisma.factories.findUnique({ where: { id: p.factory_id }, select: { name: true, contract_signed_at: true } });
        if (f && !f.contract_signed_at) {
            throw new ImportError(`«${f.name}» brendi hali shartnoma imzolamagan (verifikatsiyadan ötmagan) — mahsulotini sotuvga çiqarib bölmaydi. Brendlar → Shartnoma.`, 409);
        }
    }
    const missing: string[] = [];
    if (!p.categories.length) missing.push("kategoriya");
    if (!p.sizes.length) missing.push("o'lcham");
    if (!p.colors.length) missing.push("rang");
    if (!p.product_images.length) missing.push("rasm");
    if (!p.translations.some((t) => t.lang === "uz" && t.name.trim())) missing.push("o'zbekcha nom");
    if (!(p.price > 0)) missing.push("narx");
    if (missing.length) throw new ImportError(`Chop etishdan oldin to'ldiring: ${missing.join(", ")}`, 422);
    // tarjima qilinmagan (xitoycha) nom/tavsif mijozga chiqmasin
    const cjk = p.translations.filter((t) => hasCjk(t.name) || hasCjk(t.description)).map((t) => t.lang);
    if (cjk.length) throw new ImportError(`Nom yoki tavsifda xitoycha matn bor (${cjk.join(", ")}) — chop etishdan oldin tarjima qiling`, 422);
    await prisma.products.update({ where: { id }, data: { status: "PUBLISHED", reject_reason: null } });
    // sotuvga çiqdi — unga mos mijozlarga «siz istagan kiyimlar qöşildi»
    void pushNewProduct(id);
    return { id, already: false };
}
