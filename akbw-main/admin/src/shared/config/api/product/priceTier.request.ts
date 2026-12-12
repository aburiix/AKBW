import httpClient from '../httpClient';

export type PriceTier = 'BUDGET' | 'MID' | 'PREMIUM';

export const PRICE_TIER_LABEL: Record<PriceTier, string> = {
  BUDGET: 'Arzon',
  MID: 'Standart',
  PREMIUM: 'Premium',
};

export interface IPriceTierCategory {
  id: number;
  parentId: number | null;
  name: string;
  /** o'zida belgilangan (null — ota bo'limdan / standartdan) */
  tier_mid_from: number | null;
  tier_premium_from: number | null;
  /** amaldagi chegaralar */
  effective: { mid: number; premium: number };
  /** sotuvdagi mahsulotlar soni toifalar bo'yicha (faqat admin) */
  counts?: Partial<Record<PriceTier | 'NONE', number>>;
}

export interface IPriceTiersResponse {
  ok: boolean;
  default: { mid: number; premium: number };
  categories: IPriceTierCategory[];
}

export const getPriceTiersRequest = async (): Promise<IPriceTiersResponse> =>
  (await httpClient.get('/product/price-tiers')).data;

export const updatePriceTiersRequest = async (
  categories: {
    id: number;
    tier_mid_from: number | null;
    tier_premium_from: number | null;
  }[],
): Promise<{ ok: boolean; message: string; changed: number }> =>
  (await httpClient.put('/product/price-tiers', { categories })).data;
