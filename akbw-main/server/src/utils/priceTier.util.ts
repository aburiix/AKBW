/**
 * Narx toifasi: Arzon (BUDGET) / Standart (MID) / Premium (PREMIUM). Toza funksiyalar — testlar: test/priceTier.test.ts.
 * Chegaralar kategoriyada (so'm): narx < mid — Arzon; mid ≤ narx < premium — O'rta; premium ≤ narx — Premium.
 * Narx — chegirmasiz (aksiyadagi premium kiyim premiumligicha qoladi).
 * Mavjud mahsulotlar migratsiyada (20261210200000_price_tier) xuddi shu qoida bilan hisoblangan.
 */

export const PRICE_TIERS = ["BUDGET", "MID", "PREMIUM"] as const;
export type PriceTier = (typeof PRICE_TIERS)[number];

export type Thresholds = { mid: number; premium: number };

/** Hech qaysi kategoriyada chegara bo'lmasa */
export const DEFAULT_THRESHOLDS: Thresholds = { mid: 200_000, premium: 800_000 };

export type CategoryTierRow = {
    id: number;
    parentId: number | null;
    tier_mid_from: number | null;
    tier_premium_from: number | null;
};

export function tierOf(price: number, t: Thresholds): PriceTier {
    if (price < t.mid) return "BUDGET";
    if (price < t.premium) return "MID";
    return "PREMIUM";
}

/** Kategoriyaning amaldagi chegaralari: har biri alohida — o'zi → ota → standart. own — o'zida yoki otasida biror chegara bormi */
export function effectiveThresholds(
    id: number,
    byId: Map<number, CategoryTierRow>,
    def: Thresholds = DEFAULT_THRESHOLDS,
): Thresholds & { own: boolean } {
    const c = byId.get(id);
    const p = c?.parentId != null ? byId.get(c.parentId) : undefined;
    const mid = c?.tier_mid_from ?? p?.tier_mid_from ?? null;
    const premium = c?.tier_premium_from ?? p?.tier_premium_from ?? null;
    return { mid: mid ?? def.mid, premium: premium ?? def.premium, own: mid !== null || premium !== null };
}

/** Mahsulot chegaralari: kategoriyalaridan id bo'yicha birinchisi (chegarasi bor), bo'lmasa standart */
export function productThresholds(
    categoryIds: number[],
    byId: Map<number, CategoryTierRow>,
    def: Thresholds = DEFAULT_THRESHOLDS,
): Thresholds {
    for (const id of [...categoryIds].sort((a, b) => a - b)) {
        const e = effectiveThresholds(id, byId, def);
        if (e.own) return { mid: e.mid, premium: e.premium };
    }
    return def;
}

/**
 * Admin yangi chegaralarni saqlashdan oldin: har bir kategoriyaning amaldagi chegarasi to'g'rimi
 * (Standart < Premium). Qaytaradi: xato matni yoki null.
 */
export function validateTiers(rows: CategoryTierRow[], nameOf: (id: number) => string): string | null {
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const r of rows) {
        for (const v of [r.tier_mid_from, r.tier_premium_from]) {
            if (v !== null && (!Number.isInteger(v) || v < 1000 || v > 1_000_000_000)) {
                return `«${nameOf(r.id)}»: chegara 1 000 – 1 000 000 000 söm oralig'ida butun son bölsin`;
            }
        }
        const e = effectiveThresholds(r.id, byId);
        if (e.mid >= e.premium) {
            return `«${nameOf(r.id)}»: «Standart» chegarasi (${e.mid.toLocaleString("ru-RU")}) «Premium» dan (${e.premium.toLocaleString("ru-RU")}) kichik bölsin`;
        }
    }
    return null;
}

export function tierFilter(raw: unknown): PriceTier[] | null {
    const list = String(raw ?? "")
        .toUpperCase()
        .split(",")
        .map((x) => x.trim());
    const out = PRICE_TIERS.filter((t) => list.includes(t));
    return out.length ? out : null;
}
