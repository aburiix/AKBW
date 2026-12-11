import { prisma } from "../db/client.js";
import { PRICE_TIERS, productThresholds, tierOf, type CategoryTierRow, type PriceTier } from "../utils/priceTier.util.js";

const loadCategories = async () => {
    const rows: CategoryTierRow[] = await prisma.categories.findMany({
        select: { id: true, parentId: true, tier_mid_from: true, tier_premium_from: true },
    });
    return new Map(rows.map((r) => [r.id, r]));
};

/**
 * Mahsulot(lar) narx toifasini qayta hisoblaydi va o'zgarganini saqlaydi.
 * ids berilmasa — hamma mahsulot (admin chegaralarni o'zgartirganda). Qaytaradi: o'zgargan mahsulotlar soni.
 * Xato bo'lsa ham mahsulot saqlanishi buzilmasin — chaqiruvchi .catch() qiladi.
 */
export async function recomputePriceTiers(ids?: number[]): Promise<number> {
    if (ids && !ids.length) return 0;
    const [byId, products] = await Promise.all([
        loadCategories(),
        prisma.products.findMany({
            where: ids ? { id: { in: ids } } : {},
            select: { id: true, price: true, price_tier: true, categories: { select: { id: true } } },
        }),
    ]);
    const changes = new Map<PriceTier, number[]>(PRICE_TIERS.map((t) => [t, []]));
    for (const p of products) {
        const t = tierOf(p.price, productThresholds(p.categories.map((c) => c.id), byId));
        if (t !== p.price_tier) changes.get(t)!.push(p.id);
    }
    let n = 0;
    for (const [tier, list] of changes) {
        if (!list.length) continue;
        const r = await prisma.products.updateMany({ where: { id: { in: list } }, data: { price_tier: tier } });
        n += r.count;
    }
    return n;
}

/** Saqlangandan keyin bitta mahsulot uchun — xato mahsulot javobini to'xtatmaydi */
export const refreshTier = (id: number) => recomputePriceTiers([id]).catch(() => 0);

/** Yangi mahsulot uchun (yaratishdan oldin): narx va kategoriyalardan toifa */
export async function computeTier(price: number, categoryIds: number[]): Promise<PriceTier> {
    return tierOf(price, productThresholds(categoryIds, await loadCategories()));
}
