/**
 * Saytdagi «Brendlar»: sotuvchi (Factories) mijozga brend sifatida ko'rinadi.
 * Mijozga faqat ochiq maydonlar: id, nom, slug, logotip (login/telefon/rekvizit — yo'q).
 * Faqat FAOL (ACTIVE) brendlar ko'rsatiladi.
 */

/** Prisma select: mahsulot bilan birga olinadigan brend maydonlari */
export const BRAND_SELECT = { id: true, name: true, logo: true, status: true, legal_type: true } as const;

const TRANSLIT: Record<string, string> = {
    "ö": "o", "ğ": "g", "ş": "sh", "ç": "ch", "ı": "i", "ü": "u",
    "ʻ": "", "ʼ": "", "'": "", "‘": "", "’": "", "`": "",
};

/** URL uchun: «KIP Wear» → «kip-wear» (o'zbek harflari lotinga) */
export function brandSlug(name: string): string {
    const s = String(name ?? "")
        .toLowerCase()
        .replace(/[öğşçıü'ʻʼ‘’`]/g, (ch) => TRANSLIT[ch] ?? "")
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9а-яё]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return s || "brend";
}

/** Brend manzili: «12-kip-wear» — nom o'zgarsa ham id orqali topiladi */
export const brandPath = (b: { id: number; name: string }) => `${b.id}-${brandSlug(b.name)}`;

/** «12-kip-wear» yoki «12» → 12 */
export const brandIdFromParam = (param: string): number | null => {
    const m = String(param ?? "").match(/^(\d+)/);
    return m ? Number(m[1]) : null;
};

/** Mijozga ochiq: BRAND — rasmiy (MChJ / YATT), PERSON — jismoniy shaxs */
export type SellerType = "BRAND" | "PERSON";
export type PublicBrand = { id: number; name: string; slug: string; logo: string | null; seller_type: SellerType };

export const sellerTypeOf = (legal_type?: string | null): SellerType => (legal_type === "JISMONIY" ? "PERSON" : "BRAND");

/** Mahsulot javobiga qo'shiladigan brend (faqat faol bo'lsa) */
export function publicBrand(
    f: { id: number; name: string; logo: string | null; status: string; legal_type?: string | null } | null | undefined,
): PublicBrand | null {
    if (!f || f.status !== "ACTIVE") return null;
    return { id: f.id, name: f.name, slug: brandPath(f), logo: f.logo, seller_type: sellerTypeOf(f.legal_type) };
}
