/**
 * Qoldiq: sotuvchi kiritgan son − o'shandan keyingi sotuvlar.
 * Sotuv = to'langan (PAID) buyurtma qatori, jo'natmasi bekor (CANCELLED) qilinmagan.
 * Shu sababli bekor qilinsa yoki to'lov qaytarilsa — qoldiq o'zi tiklanadi; alohida «ayirish» yozuvi yo'q.
 * Band: to'lov boşlangan (tranzaksiya oçilgan) buyurtma HOLD_MIN daqiqa boşqalarga sotilmaydi — oxirgi donani ikki kişi to'lamasin.
 */
import { prisma } from "../db/client.js";
import type { Prisma } from "../generated/prisma/client/index.js";
import { availableOf, checkOrder, planStockUpdate, type StockRow, type StockView, type Variant } from "../utils/stock.util.js";

type Raw = {
    productId: number;
    sizeId: number | null;
    colorId: number | null;
    quantity: number;
    sold: bigint | number | null;
    reserved: bigint | number | null;
};
type Db = typeof prisma | Prisma.TransactionClient;

/** To'lov boşlangan buyurtma mahsuloti şunça daqiqa band turadi (Payme tranzaksiyasi 12 daqiqada eskiradi) */
export const HOLD_MIN = 15;

/**
 * Qoldiq qatorlari: sotilgani (PAID) va band qilingani (boşqa buyurtmalar: to'lov tranzaksiyasi oçilgan, hali to'lanmagan,
 * HOLD_MIN daqiqadan eski emas). exceptOrderId — öz buyurtmasining bandi hisobga olinmaydi.
 */
async function queryRows(db: Db, productIds: number[], exceptOrderId: number | null): Promise<Map<number, StockRow[]>> {
    const map = new Map<number, StockRow[]>();
    if (!productIds.length) return map;
    const except = exceptOrderId ?? -1;
    const rows = await db.$queryRaw<Raw[]>`
        SELECT ps."productId", ps."sizeId", ps."colorId", ps."quantity",
               COALESCE(SUM(oi."quantity") FILTER (
                   WHERE o."state" = 'PAID' AND (s."id" IS NULL OR s."state" <> 'CANCELLED')
               ), 0) AS sold,
               COALESCE(SUM(oi."quantity") FILTER (
                   WHERE o."state" = 'PENDING' AND o."id" <> ${except}
                     AND EXISTS (
                         SELECT 1 FROM "Transactions" t
                         WHERE t."order_id" = o."id" AND t."state" IN ('1', 'PENDING')
                           AND t."create_time" > now() - make_interval(mins => ${HOLD_MIN})
                     )
               ), 0) AS reserved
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
        const row: StockRow = {
            productId: r.productId,
            sizeId: r.sizeId,
            colorId: r.colorId,
            quantity: r.quantity,
            sold: Number(r.sold ?? 0),
            reserved: Number(r.reserved ?? 0),
        };
        const list = map.get(r.productId) ?? [];
        list.push(row);
        map.set(r.productId, list);
    }
    return map;
}

export const stockRows = (productIds: number[]) => queryRows(prisma, productIds, null);

/** Qoldiq yetmadi — to'lovni boşlab bo'lmaydi */
export class StockError extends Error {
    constructor(public errors: string[]) {
        super(errors.join("; "));
        this.name = "StockError";
    }
}

async function orderErrors(db: Db, orderId: number, rows: Map<number, StockRow[]>) {
    const items = await db.orderItem.findMany({
        where: { orderId },
        select: { productId: true, sizeId: true, colorId: true, quantity: true },
    });
    const errors = checkOrder(items, rows, (pid) => `#${pid}`);
    if (!errors.length) return errors;
    const names = await db.productTranslations.findMany({
        where: { productId: { in: items.map((i) => i.productId) }, lang: "uz" },
        select: { productId: true, name: true },
    });
    const nameOf = new Map(names.map((n) => [`#${n.productId}`, n.name]));
    return errors.map((e) => e.replace(/#\d+/, (m) => nameOf.get(m) ?? m));
}

const orderProductIds = async (db: Db, orderId: number) =>
    [...new Set((await db.orderItem.findMany({ where: { orderId }, select: { productId: true } })).map((i) => i.productId))].sort(
        (a, b) => a - b,
    );

/** To'lovdan oldin (havola, Payme/Paynet tekşiruvi): buyurtmadagi hamma narsa hali bormi. Bo'sh — bor. */
export async function orderStockErrors(orderId: number): Promise<string[]> {
    const ids = await orderProductIds(prisma, orderId);
    return orderErrors(prisma, orderId, await queryRows(prisma, ids, orderId));
}

/**
 * To'lov boşlanişi (Payme CreateTransaction, Click Prepare, Paynet Perform): mahsulotlar qulflanadi, qoldiq
 * (boşqalarning bandi bilan) tekşiriladi va şu tranzaksiya ichida `fn` tranzaksiya yozuvini yaratadi — u bandning özi.
 * Bir vaqtda kelgan ikki to'lov navbat bilan ötadi: ikkinçisi birinçining bandini körib, StockError oladi.
 */
export async function holdStock<T>(orderId: number, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return prisma.$transaction(
        async (tx) => {
            const ids = await orderProductIds(tx, orderId);
            for (const id of ids) await tx.$queryRaw`SELECT 1 AS ok FROM (SELECT pg_advisory_xact_lock(7341, ${id}::int)) l`;
            const errors = await orderErrors(tx, orderId, await queryRows(tx, ids, orderId));
            if (errors.length) throw new StockError(errors);
            return fn(tx);
        },
        { timeout: 15000, maxWait: 10000 },
    );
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
