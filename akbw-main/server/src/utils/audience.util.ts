/**
 * Mahsulot kim uchun: jins va yosh guruhlari. Toza funksiyalar — testlar: test/audience.test.ts.
 * Mavjud mahsulotlar migratsiyada (20261210180000_product_audience) xuddi shu qoida bilan to'ldirilgan.
 */

export const GENDERS = ["FEMALE", "MALE", "UNISEX"] as const;
export type Gender = (typeof GENDERS)[number];

export const AGE_GROUPS = ["BABY", "TODDLER", "KID", "TEEN", "ADULT"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

/** Yosh guruhi chegaralari (yil): from ≤ yosh < to */
export const AGE_RANGES: Record<AgeGroup, { from: number; to: number }> = {
    BABY: { from: 0, to: 2 },
    TODDLER: { from: 2, to: 7 },
    KID: { from: 7, to: 12 },
    TEEN: { from: 12, to: 18 },
    ADULT: { from: 18, to: 200 },
};

/** Yoshdan (to'liq yil) guruh */
export function ageGroupOf(years: number): AgeGroup {
    for (const g of AGE_GROUPS) if (years < AGE_RANGES[g].to) return g;
    return "ADULT";
}

/** Tug'ilgan sanadan to'liq yosh (bugungi kun bo'yicha) */
export function ageYears(birth: Date, now = new Date()): number {
    let y = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) y--;
    return Math.max(0, y);
}

/** Kategoriya nomlari (uz, yangi alifbo) — katalogdagi bo'lim va bolalar kategoriyalari */
// «Bolalar» bo'limi kiyim turi böyiça (2026-12-13): jinsi nomdan bilinmaydi → UNISEX, yoş 2–12; «Bodi va kombinezonlar» — çaqaloq.
// Qizlar / Öğil bolalar / Çaqaloqlar — eski kategoriyalar (endi yöq, eski ma'lumot uçun qoldi).
const TAG_BY_NAME: Record<string, "WOMAN" | "MAN" | "GIRL" | "BOY" | "BABY" | "KID"> = {
    ayollar: "WOMAN",
    erkaklar: "MAN",
    qizlar: "GIRL",
    "öğil bolalar": "BOY",
    çaqaloqlar: "BABY",
    bolalar: "KID",
    "bodi va kombinezonlar": "BABY",
};

export type CategoryRef = { name: string; parentName?: string | null };

/**
 * Kategoriyalardan taxmin: «Ayollar → Köylaklar» → FEMALE, [ADULT]; «Bolalar → Qizlar» → FEMALE, [TODDLER, KID];
 * «Çaqaloqlar» → UNISEX, [BABY]. Poyabzal/Aksessuar kabi aniqlab bo'lmaydiganlar → null, [].
 * Ham ayol, ham erkak bo'limida bo'lsa — UNISEX.
 */
export function inferAudience(cats: CategoryRef[]): { gender: Gender | null; age_groups: AgeGroup[] } {
    const tags = new Set<string>();
    for (const c of cats) {
        // bolalar kategoriyasi ota bo'limdan ustun (Qizlar → Bolalar emas, GIRL)
        const own = TAG_BY_NAME[c.name.trim().toLowerCase()];
        const parent = c.parentName ? TAG_BY_NAME[c.parentName.trim().toLowerCase()] : undefined;
        const t = own ?? parent;
        if (t) tags.add(t);
    }
    if (!tags.size) return { gender: null, age_groups: [] };
    const f = tags.has("WOMAN") || tags.has("GIRL");
    const m = tags.has("MAN") || tags.has("BOY");
    const gender: Gender = f && m ? "UNISEX" : f ? "FEMALE" : m ? "MALE" : "UNISEX";
    const ages = new Set<AgeGroup>();
    if (tags.has("BABY")) ages.add("BABY");
    if (tags.has("GIRL") || tags.has("BOY") || tags.has("KID")) {
        ages.add("TODDLER");
        ages.add("KID");
    }
    if (tags.has("WOMAN") || tags.has("MAN")) ages.add("ADULT");
    return { gender, age_groups: sortAges([...ages]) };
}

/** Guruhlarni yosh tartibida, takrorsiz */
export const sortAges = (a: readonly string[]): AgeGroup[] =>
    AGE_GROUPS.filter((g) => a.includes(g));

/**
 * Filtr uchun: «Ayollar» tanlansa uniseks ham chiqadi. Noto'g'ri qiymatlar tashlab yuboriladi.
 * Qaytaradi: null — filtr yo'q.
 */
export function genderFilter(raw: unknown): Gender[] | null {
    const list = String(raw ?? "")
        .toUpperCase()
        .split(",")
        .map((x) => x.trim())
        .filter((x): x is Gender => (GENDERS as readonly string[]).includes(x));
    if (!list.length) return null;
    const out = new Set<Gender>(list);
    if (out.has("FEMALE") || out.has("MALE")) out.add("UNISEX");
    return [...out];
}

export function ageFilter(raw: unknown): AgeGroup[] | null {
    const list = sortAges(
        String(raw ?? "")
            .toUpperCase()
            .split(",")
            .map((x) => x.trim()),
    );
    return list.length ? list : null;
}
