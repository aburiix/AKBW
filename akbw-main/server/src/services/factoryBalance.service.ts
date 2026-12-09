import { prisma } from "../db/client.js";

/**
 * Brend balansi — AKBW brendga qancha qarz (komissiya shartnomasi, FK 832):
 *   earned     = yetkazilgan (DELIVERED) jo'natmalardagi mahsulotlar: narx × soni (faqat to'langan buyurtmalar)
 *   commission = Σ(narx × soni × mahsulot qo'shilgan kundagi stavka) / 100 (shartnoma 5.8–5.9; yetkazish narxi kirmaydi)
 *   net        = earned − commission (brendga tegishli)
 *   paid       = AKBW o'tkazib bergan pullar (FactoryPayouts)
 *   debt       = net − paid  (balans; to'liq to'langach 0)
 * Misol: 10 × 100 000 = 1 000 000, 5% → komissiya 50 000, brendga 950 000.
 */

import { feeFromWeighted, makeBalance, type FactoryBalance } from "../utils/commission.util.js";

export { makeBalance, type FactoryBalance };

type SalesRow = { factory_id: number; total: bigint | number | null; weighted: number | string | null };

/**
 * Bir nechta (yoki barcha) brend uchun yetkazilgan sotuv va komissiya.
 * Stavka: mahsulot createdAt dagi stavka (FactoryCommissionRates), undan oldingisi bo'lmasa — eng birinchisi,
 * tarix bo'sh bo'lsa — brendning joriy stavkasi. Xuddi shu qoida: utils/commission.util.ts → rateAt.
 */
async function salesMap(factoryIds?: number[]): Promise<Map<number, { earned: number; commission: number }>> {
    const ids = factoryIds?.length ? factoryIds : null;
    const rows = await prisma.$queryRaw<SalesRow[]>`
        SELECT s."factoryId" AS factory_id,
               SUM(oi."price"::bigint * oi."quantity") AS total,
               SUM(oi."price"::bigint * oi."quantity" * COALESCE(r_at."percent", r_first."percent", f."commission_percent")) AS weighted
        FROM "OrderItem" oi
        JOIN "Shipment" s ON s."id" = oi."shipmentId"
        JOIN "Orders" o ON o."id" = s."orderId"
        JOIN "Factories" f ON f."id" = s."factoryId"
        LEFT JOIN "Products" p ON p."id" = oi."productId"
        LEFT JOIN LATERAL (
            SELECT cr."percent" FROM "FactoryCommissionRates" cr
            WHERE cr."factory_id" = s."factoryId" AND cr."effective_from" <= p."createdAt"
            ORDER BY cr."effective_from" DESC LIMIT 1
        ) r_at ON true
        LEFT JOIN LATERAL (
            SELECT cr."percent" FROM "FactoryCommissionRates" cr
            WHERE cr."factory_id" = s."factoryId"
            ORDER BY cr."effective_from" ASC LIMIT 1
        ) r_first ON true
        WHERE s."state" = 'DELIVERED' AND o."state" = 'PAID' AND s."factoryId" IS NOT NULL
          AND (${ids}::int[] IS NULL OR s."factoryId" = ANY(${ids}::int[]))
        GROUP BY s."factoryId"`;
    return new Map(
        rows.map((r) => [
            Number(r.factory_id),
            { earned: Number(r.total ?? 0), commission: feeFromWeighted(Number(r.weighted ?? 0)) },
        ]),
    );
}

async function paidMap(factoryIds?: number[]) {
    const rows = await prisma.factoryPayouts.groupBy({
        by: ["factory_id"],
        where: factoryIds?.length ? { factory_id: { in: factoryIds } } : {},
        _sum: { amount: true },
        _max: { paid_at: true },
    });
    return new Map(rows.map((r) => [r.factory_id, { paid: r._sum?.amount ?? 0, last: r._max?.paid_at ?? null }]));
}

async function percentOf(factoryId: number) {
    const f = await prisma.factories.findUnique({ where: { id: factoryId }, select: { commission_percent: true } });
    return f?.commission_percent;
}

export async function getFactoryBalance(factoryId: number): Promise<FactoryBalance> {
    const [sales, paid, percent] = await Promise.all([salesMap([factoryId]), paidMap([factoryId]), percentOf(factoryId)]);
    const s = sales.get(factoryId);
    return makeBalance(s?.earned ?? 0, s?.commission ?? 0, percent ?? NaN, paid.get(factoryId)?.paid ?? 0);
}

/** Admin: hamma brendlar balansi */
export async function getAllBalances() {
    const [sales, paid] = await Promise.all([salesMap(), paidMap()]);
    return { sales, paid };
}
