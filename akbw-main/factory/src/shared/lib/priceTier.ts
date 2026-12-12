/**
 * Narx toifasi (Arzon / Standart / Premium) — server bilan bir xil qoida: server/src/utils/priceTier.util.ts.
 * Kabinetda faqat ko'rsatish uçun; haqiqiy toifani server saqlaşda hisoblaydi.
 */
export type PriceTier = 'BUDGET' | 'MID' | 'PREMIUM';

export const PRICE_TIER_LABEL: Record<PriceTier, string> = {
  BUDGET: 'Arzon',
  MID: 'Standart',
  PREMIUM: 'Premium',
};

export interface PriceTierCategory {
  id: number;
  parentId: number | null;
  name: string;
  tier_mid_from: number | null;
  tier_premium_from: number | null;
  effective: { mid: number; premium: number };
}

export interface PriceTiersInfo {
  default: { mid: number; premium: number };
  categories: PriceTierCategory[];
}

/** Mahsulot chegaralari: kategoriyalaridan id böyiça birinçisi (öz yoki ota böliminda chegara bor), bölmasa standart */
export function thresholdsFor(
  categoryIds: number[],
  info: PriceTiersInfo,
): { mid: number; premium: number; category?: string } {
  const byId = new Map(info.categories.map((c) => [c.id, c]));
  for (const id of [...categoryIds].sort((a, b) => a - b)) {
    const c = byId.get(id);
    if (!c) continue;
    const p = c.parentId != null ? byId.get(c.parentId) : undefined;
    const own =
      c.tier_mid_from != null ||
      c.tier_premium_from != null ||
      p?.tier_mid_from != null ||
      p?.tier_premium_from != null;
    if (own) return { ...c.effective, category: c.name };
  }
  return info.default;
}

export function tierOf(
  price: number,
  t: { mid: number; premium: number },
): PriceTier {
  if (price < t.mid) return 'BUDGET';
  if (price < t.premium) return 'MID';
  return 'PREMIUM';
}
