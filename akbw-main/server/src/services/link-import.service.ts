import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { ImportError, aiAvailable, assertPublicUrl, importProduct } from "./import.service.js";

/**
 * Admin panelda "Link orqali qo'shish": server sahifani o'zi ochadi, nom/narx/tavsif/rasmlarni oladi
 * va importProduct() ga beradi (narx formulasi + AI matn + rasmlarni ko'chirish → "Kutishda").
 *
 * Ma'lumot olish tartibi:
 *  1) tuzilgan ma'lumot: JSON-LD Product, Open Graph / meta teglar (ko'p internet-do'konlarda bor);
 *  2) yetishmasa va AI kaliti bo'lsa — sahifa matni va rasm ro'yxatidan AI ajratib oladi.
 * 1688 / Taobao kabi saytlar serverdan kelgan so'rovni ko'pincha bloklaydi (kirish/captcha sahifasi) —
 * bunday holatda aniq xabar qaytariladi: shu mahsulotni Chrome kengaytmasi bilan qo'shish kerak.
 */

const MAX_HTML_BYTES = 4 * 1024 * 1024;
const UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

type Extracted = { title: string; price: string; description: string; images: string[]; sku_text: string };

async function fetchPage(url: string): Promise<{ html: string; finalUrl: string }> {
    let current = await assertPublicUrl(url, "sayt");
    // qayta yo'naltirishlarni qo'lda kuzatamiz — har bir manzil ichki tarmoqqa olib bormasligi tekshiriladi
    for (let hop = 0; hop < 5; hop++) {
        const res = await fetch(current, {
            redirect: "manual",
            signal: AbortSignal.timeout(25000),
            headers: {
                "User-Agent": UA,
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "zh-CN,zh;q=0.9,ru;q=0.8,en;q=0.7",
            },
        }).catch(() => null);
        if (!res) throw new ImportError("Sahifani ochib bo'lmadi (tarmoq yoki vaqt tugadi)", 502);
        if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
            current = await assertPublicUrl(new URL(res.headers.get("location")!, current).toString(), "sayt");
            continue;
        }
        if (res.status === 403 || res.status === 429 || res.status === 503)
            throw new ImportError(`Sayt so'rovni rad etdi (HTTP ${res.status}). Bu mahsulotni Chrome kengaytmasi bilan qo'shing.`, 422);
        if (!res.ok) throw new ImportError(`Sahifa ochilmadi (HTTP ${res.status})`, 422);
        const type = res.headers.get("content-type") ?? "";
        if (!/html|xml/i.test(type)) throw new ImportError("Havola mahsulot sahifasi emas (HTML emas)", 422);
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > MAX_HTML_BYTES) throw new ImportError("Sahifa juda katta", 422);
        // kodirovka: GBK sahifalar (eski Taobao) uchun
        const charset = /charset=([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.toString("latin1"))?.[1] ?? "utf-8";
        let html: string;
        try {
            html = new TextDecoder(charset.toLowerCase()).decode(buf);
        } catch {
            html = buf.toString("utf8");
        }
        return { html, finalUrl: current.toString() };
    }
    throw new ImportError("Juda ko'p qayta yo'naltirish", 422);
}

const decodeEntities = (s: string) =>
    s
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ")
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replace(/&amp;/g, "&");

const meta = (html: string, key: string) => {
    const re = new RegExp(
        `<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${key}["']`,
        "i",
    );
    const m = re.exec(html);
    return decodeEntities((m?.[1] ?? m?.[2] ?? "").trim());
};

function jsonLdProduct(html: string): Record<string, any> | null {
    const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
    for (const b of blocks) {
        try {
            const json = JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/gi, ""));
            const items = (Array.isArray(json) ? json : [json]).flatMap((x: any) => [x, ...(Array.isArray(x?.["@graph"]) ? x["@graph"] : [])]);
            const p = items.find((x: any) => x?.["@type"] === "Product" || (Array.isArray(x?.["@type"]) && x["@type"].includes("Product")));
            if (p) return p;
        } catch {
            /* buzilgan blok */
        }
    }
    return null;
}

const absolutize = (u: string, base: string) => {
    try {
        const s = u.trim().startsWith("//") ? `https:${u.trim()}` : u.trim();
        return new URL(s, base).toString();
    } catch {
        return "";
    }
};

/** Sahifadagi rasm havolalari (ikonka/sprite emas, katta rasmlar avval) */
function collectImages(html: string, base: string): string[] {
    const found = new Set<string>();
    const re = /(?:src|data-src|data-lazy-src|data-original|content)=["']([^"']+\.(?:jpe?g|png|webp|avif)(?:[?#][^"']*)?)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) && found.size < 80) {
        const u = absolutize(decodeEntities(m[1]!), base);
        if (u && !/sprite|icon|logo|avatar|placeholder|blank|loading|\.gif/i.test(u)) found.add(u);
    }
    return [...found];
}

/** HTML → o'qiladigan matn (AI uchun) */
function visibleText(html: string): string {
    return decodeEntities(
        html
            .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>/gi, " ")
            .replace(/<[^>]+>/g, " "),
    )
        .replace(/\s+/g, " ")
        .trim();
}

function looksBlocked(html: string, title: string): boolean {
    return /captcha|验证码|滑动验证|安全验证|login\.(?:1688|taobao|tmall)|punish|x5sec|access denied|robot check|请登录|登录/i.test(
        `${title} ${html.slice(0, 20000)}`,
    );
}

function structured(html: string, base: string): Extracted {
    const ld = jsonLdProduct(html);
    const offers = Array.isArray(ld?.offers) ? ld?.offers[0] : ld?.offers;
    const ldImages = ld?.image ? (Array.isArray(ld.image) ? ld.image : [ld.image]).map((x: any) => (typeof x === "string" ? x : x?.url)) : [];
    const title =
        (typeof ld?.name === "string" && ld.name) || meta(html, "og:title") || decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
    const priceNum = offers?.price ?? offers?.lowPrice ?? meta(html, "product:price:amount") ?? meta(html, "og:price:amount");
    const currency = offers?.priceCurrency ?? meta(html, "product:price:currency") ?? "";
    const price = priceNum ? `${priceNum} ${currency}`.trim() : "";
    const description = (typeof ld?.description === "string" && ld.description) || meta(html, "og:description") || meta(html, "description");
    const images = [
        ...ldImages.filter(Boolean).map((u: string) => absolutize(u, base)),
        ...[meta(html, "og:image")].filter(Boolean).map((u) => absolutize(u, base)),
    ];
    return { title: title.trim(), price, description: description.trim(), images: [...new Set(images.filter(Boolean))], sku_text: "" };
}

const EXTRACT_SCHEMA = {
    type: "object",
    properties: {
        is_product_page: { type: "boolean" },
        title: { type: "string" },
        price: { type: "string" },
        description: { type: "string" },
        image_indexes: { type: "array", items: { type: "integer" } },
        sku_text: { type: "string" },
    },
    required: ["is_product_page", "title", "price", "description", "image_indexes", "sku_text"],
    additionalProperties: false,
} as const;

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

/** AI: sahifa matni va rasm ro'yxatidan mahsulot ma'lumotini ajratadi */
async function aiExtract(text: string, images: string[], url: string): Promise<Extracted & { is_product_page: boolean }> {
    const list = images.slice(0, 60).map((u, i) => `${i}: ${u}`).join("\n");
    let msg;
    try {
        msg = await getClient().beta.messages.parse({
            model: process.env.IMPORT_MODEL || "claude-opus-5-5",
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low", format: betaJSONSchemaOutputFormat(EXTRACT_SCHEMA) },
            system:
                "Siz internet-do'kon sahifasidan bitta mahsulot ma'lumotini ajratib olasiz. Faqat sahifada bor narsani oling, o'ylab topmang. " +
                "title — mahsulot nomi (asl tilida). price — asosiy narx valyuta belgisi bilan (masalan '¥89.50' yoki '$12'); oraliq bo'lsa eng kichigi. " +
                "description — material, fason, xususiyatlar (asl tilida, 1500 belgigacha). image_indexes — ro'yxatdagi shu MAHSULOTning o'z rasmlari " +
                "(asosiy rasm birinchi, 8 tagacha; boshqa mahsulotlar, banner, ikonka emas). sku_text — rang va o'lcham variantlari matni. " +
                "Sahifa mahsulot sahifasi bo'lmasa (kirish, captcha, ro'yxat) is_product_page=false.",
            messages: [{ role: "user", content: `URL: ${url}\n\nSahifa matni:\n${text.slice(0, 15000)}\n\nRasmlar:\n${list}` }],
        });
    } catch (e) {
        if (e instanceof Anthropic.APIError) throw new ImportError(`AI xatosi (${e.status})`, 502);
        throw new ImportError("AI bilan bog'lanib bo'lmadi", 502);
    }
    if (msg.stop_reason === "refusal" || !msg.parsed_output) throw new ImportError("AI sahifani o'qiy olmadi", 422);
    const r = msg.parsed_output as { is_product_page: boolean; title: string; price: string; description: string; image_indexes: number[]; sku_text: string };
    return {
        is_product_page: r.is_product_page,
        title: r.title,
        price: r.price,
        description: r.description,
        sku_text: r.sku_text,
        images: r.image_indexes.map((i) => images[i]).filter((u): u is string => !!u),
    };
}

export async function importFromLink(input: { url: string; categories?: number[] }, publicBase: string) {
    const { html, finalUrl } = await fetchPage(input.url);
    const pageTitle = decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
    if (looksBlocked(html, pageTitle))
        throw new ImportError("Sayt kirish yoki captcha sahifasini ko'rsatdi (botlarni bloklaydi). Bu mahsulotni Chrome kengaytmasi bilan qo'shing.", 422);

    const s = structured(html, finalUrl);
    const allImages = [...new Set([...s.images, ...collectImages(html, finalUrl)])];
    let data: Extracted = { ...s, images: s.images.length ? s.images : allImages.slice(0, 8) };
    let source = "sahifa";

    // tuzilgan ma'lumot yetarli bo'lmasa — AI
    const weak = !data.title || !data.price || data.images.length < 2;
    if (weak && aiAvailable()) {
        const ai = await aiExtract(visibleText(html), allImages, finalUrl);
        if (!ai.is_product_page) throw new ImportError("Bu havola mahsulot sahifasi emas (yoki sayt kirishni talab qilyapti)", 422);
        data = {
            title: ai.title || data.title,
            price: ai.price || data.price,
            description: ai.description || data.description,
            images: ai.images.length ? ai.images : data.images,
            sku_text: ai.sku_text,
        };
        source = "AI";
    }

    const missing = [!data.title && "nom", !data.price && "narx", !data.images.length && "rasm"].filter(Boolean);
    if (missing.length) {
        const hint = aiAvailable() ? "" : " Serverda AI kaliti yo'q — u bo'lsa ko'proq saytlardan olinadi.";
        throw new ImportError(`Sahifadan topilmadi: ${missing.join(", ")}. Bu mahsulotni Chrome kengaytmasi bilan qo'shing.${hint}`, 422);
    }

    const result = await importProduct(
        {
            url: input.url,
            title: data.title,
            description: data.description,
            price: data.price,
            images: data.images,
            sku_text: data.sku_text,
            ...(input.categories?.length ? { categories: input.categories } : {}),
        },
        publicBase,
    );
    return { ...result, source };
}
