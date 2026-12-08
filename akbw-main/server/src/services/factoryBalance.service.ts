import { prisma } from "../db/client.js";

/**
 * Brend balansi — AKBW brendga qancha qarz:
 *   earned = yetkazilgan (DELIVERED) jo'natmalardagi mahsulotlar: narx × soni (faqat to'langan buyurtmalar)
 *   paid   = AKBW o'tkazib bergan pullar (FactoryPayouts)
 *   debt   = earned − paid  (balans; to'liq to'langach 0)
 */

export type FactoryBalance = { earned: number; paid: number; debt: number };

/** Bir nechta (yoki barcha) brend uchun yetkazilgan sotuv summasi */
async function earnedMap(factoryIds?: number[]): Promise<Map<number, number>> {
    const rows = factoryIds?.length
        ? await prisma.$queryRaw<{ factory_id: number; total: bigint | null }[]>`
            SELECT s."factoryId" AS factory_id, SUM(oi."price"::bigint * oi."quantity") AS total
            FROM "OrderItem" oi
            JOIN "Shipment" s ON s."id" = oi."shipmentId"
            JOIN "Orders" o ON o."id" = s."orderId"
            WHERE s."state" = 'DELIVERED' AND o."state" = 'PAID' AND s."factoryId" = ANY(${factoryIds})
            GROUP BY s."factoryId"`
        : await prisma.$queryRaw<{ factory_id: number; total: bigint | null }[]>`
            SELECT s."factoryId" AS factory_id, SUM(oi."price"::bigint * oi."quantity") AS total
            FROM "OrderItem" oi
            JOIN "Shipment" s ON s."id" = oi."shipmentId"
            JOIN "Orders" o ON o."id" = s."orderId"
            WHERE s."state" = 'DELIVERED' AND o."state" = 'PAID' AND s."factoryId" IS NOT NULL
            GROUP BY s."factoryId"`;
    return new Map(rows.map((r) => [Number(r.factory_id), Number(r.total ?? 0)]));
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

export async function getFactoryBalance(factoryId: number): Promise<FactoryBalance> {
    const [earned, paid] = await Promise.all([earnedMap([factoryId]), paidMap([factoryId])]);
    const e = earned.get(factoryId) ?? 0;
    const p = paid.get(factoryId)?.paid ?? 0;
    return { earned: e, paid: p, debt: e - p };
}

/** Admin: hamma brendlar balansi */
export async function getAllBalances() {
    const [earned, paid] = await Promise.all([earnedMap(), paidMap()]);
    return { earned, paid };
}
