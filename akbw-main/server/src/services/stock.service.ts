/**
 * Qoldiq: sotuvchi kiritgan son − o'shandan keyingi sotuvlar.
 * Sotuv = to'langan (PAID) buyurtma qatori, jo'natmasi bekor (CANCELLED) qilinmagan.
 * Shu sababli bekor qilinsa yoki to'lov qaytarilsa — qoldiq o'zi tiklanadi; alohida «ayirish» yozuvi yo'q.
 */
import { prisma } from "../db/client.js";
import { availableOf, planStockUpdate, type StockRow, type StockView, type Variant } from "../utils/stock.util.js";

type Raw = { productId: number; sizeId: number | null; colorId: number | null; quantity: number; sold: bigint | number | null };

export async function stockRows(productIds: number[]): Promise<Map<number, StockRow[]>> {
    const map = new Map<number, StockRow[]>();
    if (!productIds.length) return map;
    const rows = await prisma.$queryRaw<Raw[]>`
        SELECT ps."productId", ps."sizeId", ps."colorId", ps."quantity",
               COALESCE(SUM(oi."quantity") FILTER (
                   WHERE o."state" = 'PAID' AND (s."id" IS NULL OR s."state" <> 'CANCELLED')
               ), 0) AS sold
        FROM "ProductStock" ps
        LEFT JOIN "OrderItem" oi ON oi."productId" = ps."productId"
             AND (ps."sizeId" IS NULL OR oi."sizeId" = ps."sizeId")
             AND (ps."colorId" IS NULL OR oi."colorId" = ps."colorId")
             AND oi."createdAt" >= ps."set_at"
        LEFT JOIN "Orders" o ON o."id" = oi."orderId"
        LEFT JOIN "Shipment" s ON s."id" = oi."shipmentId"
        WHERE ps."productId" = ANY(${productIds}::int[])
        GROUP BY ps."id"`;
    for (const r of rows) {
        const row: StockRow = { productId: r.productId, sizeId: r.sizeId, colorId: r.colorId, quantity: r.quantity, sold: Number(r.sold ?? 0) };
        const list = map.get(r.productId) ?? [];
        list.push(row);
        map.set(r.productId, list);
    }
    return map;
}

/** Mijoz va kabinet uchun ko'rinish */
export const viewOf = (rows: StockRow[] | undefined): StockView[] =>
    (rows ?? []).map((r) => ({ sizeId: r.sizeId, colorId: r.colorId, quantity: r.quantity, sold: r.sold, available: availableOf(r) }));

/** null — qoldiq kuzatilmaydi; aks holda jami mavjud dona */
export const totalAvailable = (rows: StockRow[] | undefined) => (rows?.length ? rows.reduce((s, r) => s + availableOf(r), 0) : null);

/** Sotuvchi yangi qoldiqni saqlaydi (o'zgarmagan variantlar tegilmaydi) */
export async function saveStock(productId: number, incoming: (Variant & { quantity: number })[]) {
    const current = (await stockRows([productId])).get(productId) ?? [];
    const { upsert, remove } = planStockUpdate(current, incoming);
    const now = new Date();
    await prisma.$transaction(async (tx) => {
        for (const r of remove) {
            await tx.productStock.deleteMany({ where: { productId, sizeId: r.sizeId, colorId: r.colorId } });
        }
        for (const r of upsert) {
            const ex = await tx.productStock.findFirst({ where: { productId, sizeId: r.sizeId, colorId: r.colorId }, select: { id: true } });
            if (ex) await tx.productStock.update({ where: { id: ex.id }, data: { quantity: r.quantity, set_at: now } });
            else await tx.productStock.create({ data: { productId, sizeId: r.sizeId, colorId: r.colorId, quantity: r.quantity, set_at: now } });
        }
    });
}
