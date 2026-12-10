/**
 * Mahsulot matni va ochiq javoblar uchun yordamchilar.
 * Maqsad: mijozga manba narxi (¥), yetkazib beruvchi havolasi va tarjima qilinmagan (xitoycha) matn chiqmasin.
 */

/** Xitoy/yapon/koreys belgilari (CJK) bormi */
export const hasCjk = (s: string | null | undefined): boolean =>
    /[぀-ヿ㐀-䶿一-鿿가-힯豈-﫿]/.test(String(s ?? ""));

/** Manba narxi yozilgan qatorlar: "Narx oralig'i: ¥41.98-49.98", "价格: ¥30", "Price: CNY 12" va h.k. */
const PRICE_LINE = /^\s*(narx[^:\n]*|цена[^:\n]*|price[^:\n]*|价格|价钱|批发价|单价)\s*[:：].*$/gimu;
/** Qator ichidagi yuan narxlari: "¥41.98-49.98", "￥30", "41.98元", "CNY 12" */
const YUAN = /(?:[¥￥]\s*\d[\d.,]*(?:[-–~]\s*[¥￥]?\s*\d[\d.,]*)?|\d[\d.,]*\s*元|\b(?:CNY|RMB)\s*\d[\d.,]*(?:\s*[-–~]\s*\d[\d.,]*)?)/giu;

/** Tavsifdan manba narxini olib tashlaydi (qolgan matn o'zgarmaydi) */
export function stripSourcePrice(text: string | null | undefined): string {
    if (!text) return "";
    return String(text)
        .replace(PRICE_LINE, "")
        .replace(YUAN, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/** Faqat admin ko'radigan maydonlar (yetkazib beruvchi havolasi, manba narxi) */
const PRIVATE_FIELDS = ["actual_product_link", "source_price", "source_currency"] as const;

/** Ochiq (admin bo'lmagan) javob uchun mahsulot: maxfiy maydonlar va tavsifdagi ¥ narx olib tashlanadi */
export function toPublicProduct<T extends Record<string, any>>(p: T): T {
    if (!p) return p;
    const out: Record<string, any> = { ...p };
    for (const f of PRIVATE_FIELDS) delete out[f];
    if (typeof out.description === "string") out.description = stripSourcePrice(out.description);
    return out as T;
}
