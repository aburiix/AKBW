import { prisma } from "../db/client.js";
import { type Request, type Response, type NextFunction } from "express";
import { OrderState, ShipmentState } from "../generated/prisma/client/index.js";
import { getFactoryBalance } from "../services/factoryBalance.service.js";

/**
 * HST statistikasi. Hisob-kitob asosi — brendning to'langan (PAID) buyurtmalari:
 * har buyurtmada brendga bitta jo'natma (Shipment) bo'ladi, summa = narx × soni.
 * Kunlar Toshkent vaqti (UTC+5) bo'yicha.
 */

const TZ_MS = 5 * 60 * 60 * 1000; // Asia/Tashkent, yozgi vaqt yo'q
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIODS = [7, 30, 90] as const;

/** Toshkent bo'yicha kun boshi (UTC Date) */
const tashkentDayStart = (d: Date) => new Date(Math.floor((d.getTime() + TZ_MS) / DAY_MS) * DAY_MS - TZ_MS);
const dayKey = (d: Date) => new Date(d.getTime() + TZ_MS).toISOString().slice(0, 10);

// Jo'natma holatlari kabinetdagi bosqichlarga guruhlanadi
const STAGE: Record<ShipmentState, "new" | "preparing" | "shipping" | "delivered" | "cancelled"> = {
    PENDING: "new",
    ORDERED_FROM_SUPPLIER: "preparing",
    SUPPLIER_CONFIRMED: "preparing",
    READY_FOR_BTS: "preparing",
    IN_TRANSIT: "shipping",
    ARRIVED_UZBEKISTAN: "shipping",
    IN_CUSTOMS: "shipping",
    SENT: "shipping",
    DELIVERED: "delivered",
    CANCELLED: "cancelled",
};

type Agg = { revenue: number; orders: number; items: number; cancelled: number };
const emptyAgg = (): Agg => ({ revenue: 0, orders: 0, items: 0, cancelled: 0 });

export const getFactoryStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const factoryId = Number(req.user);
        const daysParam = Number(req.query.days);
        const days = (PERIODS as readonly number[]).includes(daysParam) ? daysParam : 30;

        const now = new Date();
        const todayStart = tashkentDayStart(now);
        const periodStart = new Date(todayStart.getTime() - (days - 1) * DAY_MS);
        const prevStart = new Date(periodStart.getTime() - days * DAY_MS);

        const [shipments, money, catalog, reviews, workersCount, balance] = await Promise.all([
            // joriy + oldingi davr jo'natmalari (taqqoslash uchun)
            prisma.shipment.findMany({
                where: { factoryId, order: { state: OrderState.PAID }, createdAt: { gte: prevStart } },
                select: {
                    state: true,
                    createdAt: true,
                    orderItems: { select: { productId: true, price: true, quantity: true } },
                },
            }),
            // butun vaqt bo'yicha pul: yetkazilgan (balans), yo'lda, bekor qilingan
            prisma.$queryRaw<{ bucket: string; total: bigint | null }[]>`
                SELECT CASE
                         WHEN s."state" = 'DELIVERED' THEN 'delivered'
                         WHEN s."state" = 'CANCELLED' THEN 'cancelled'
                         ELSE 'in_progress'
                       END AS bucket,
                       SUM(oi."price"::bigint * oi."quantity") AS total
                FROM "OrderItem" oi
                JOIN "Shipment" s ON s."id" = oi."shipmentId"
                JOIN "Orders" o ON o."id" = s."orderId"
                WHERE s."factoryId" = ${factoryId} AND o."state" = 'PAID'
                GROUP BY bucket`,
            prisma.products.findMany({
                where: { factory_id: factoryId },
                select: { status: true, reject_reason: true },
            }),
            prisma.reviews.aggregate({
                where: { product: { factory_id: factoryId } },
                _avg: { rating: true },
                _count: { _all: true },
            }),
            prisma.workers.count({ where: { factory_id: factoryId } }),
            getFactoryBalance(factoryId),
        ]);

        // --- davrlar bo'yicha yig'ish
        const cur = emptyAgg();
        const prev = emptyAgg();
        const today = emptyAgg();
        const series = new Map<string, { revenue: number; orders: number }>();
        for (let i = 0; i < days; i++) {
            series.set(dayKey(new Date(periodStart.getTime() + i * DAY_MS)), { revenue: 0, orders: 0 });
        }
        const stages = { new: 0, preparing: 0, shipping: 0, delivered: 0, cancelled: 0 };
        const productAgg = new Map<number, { qty: number; revenue: number }>();

        for (const s of shipments) {
            const inCurrent = s.createdAt >= periodStart;
            const bucket = inCurrent ? cur : prev;
            const cancelled = s.state === ShipmentState.CANCELLED;
            const sum = s.orderItems.reduce((a, it) => a + it.price * it.quantity, 0);
            const qty = s.orderItems.reduce((a, it) => a + it.quantity, 0);

            if (cancelled) {
                bucket.cancelled++;
            } else {
                bucket.orders++;
                bucket.revenue += sum;
                bucket.items += qty;
            }
            if (!inCurrent) continue;

            stages[STAGE[s.state]]++;
            if (!cancelled) {
                const day = series.get(dayKey(s.createdAt));
                if (day) {
                    day.revenue += sum;
                    day.orders++;
                }
                for (const it of s.orderItems) {
                    const p = productAgg.get(it.productId) ?? { qty: 0, revenue: 0 };
                    p.qty += it.quantity;
                    p.revenue += it.price * it.quantity;
                    productAgg.set(it.productId, p);
                }
            }
            if (s.createdAt >= todayStart) {
                if (cancelled) today.cancelled++;
                else {
                    today.orders++;
                    today.revenue += sum;
                    today.items += qty;
                }
            }
        }

        // --- eng ko'p sotilganlar
        const topIds = [...productAgg.entries()]
            .sort((a, b) => b[1].revenue - a[1].revenue || b[1].qty - a[1].qty)
            .slice(0, 5);
        const topInfo = topIds.length
            ? await prisma.products.findMany({
                  where: { id: { in: topIds.map(([id]) => id) } },
                  select: { id: true, product_images: true, translations: { select: { lang: true, name: true } } },
              })
            : [];
        const topProducts = topIds.map(([id, a]) => {
            const p = topInfo.find((x) => x.id === id);
            const name =
                p?.translations.find((t) => t.lang === "uz")?.name || p?.translations[0]?.name || `Mahsulot #${id}`;
            return { id, name, image: p?.product_images?.[0] ?? null, qty: a.qty, revenue: a.revenue };
        });

        const moneyOf = (b: string) => Number(money.find((m) => m.bucket === b)?.total ?? 0);
        const avg = (a: Agg) => (a.orders ? Math.round(a.revenue / a.orders) : 0);
        const cancelRate = (a: Agg) => {
            const all = a.orders + a.cancelled;
            return all ? Math.round((a.cancelled / all) * 1000) / 10 : 0;
        };

        return res.status(200).json({
            ok: true,
            period: { days, from: periodStart.toISOString(), to: now.toISOString() },
            kpi: {
                revenue: { value: cur.revenue, prev: prev.revenue },
                orders: { value: cur.orders, prev: prev.orders },
                items: { value: cur.items, prev: prev.items },
                avg_check: { value: avg(cur), prev: avg(prev) },
                cancel_rate: { value: cancelRate(cur), prev: cancelRate(prev) },
            },
            today: { orders: today.orders, revenue: today.revenue, items: today.items, cancelled: today.cancelled },
            money: {
                // balans = AKBW brendga qarz (yetkazilgan − komissiya − to'langan)
                balance: balance.debt,
                paid: balance.paid,
                commission: balance.commission,
                commission_percent: balance.commission_percent,
                delivered: moneyOf("delivered"),
                in_progress: moneyOf("in_progress"),
                cancelled: moneyOf("cancelled"),
            },
            stages,
            series: [...series.entries()].map(([date, v]) => ({ date, ...v })),
            top_products: topProducts,
            catalog: {
                total: catalog.length,
                published: catalog.filter((p) => p.status === "PUBLISHED").length,
                review: catalog.filter((p) => p.status === "DRAFT" && !p.reject_reason).length,
                rejected: catalog.filter((p) => p.status === "DRAFT" && !!p.reject_reason).length,
            },
            reviews: {
                count: reviews._count._all,
                avg: reviews._avg.rating ? Math.round(reviews._avg.rating * 10) / 10 : null,
            },
            telegram: workersCount,
            // eski maydonlar (orqaga moslik)
            stats: {
                todayOrdersCount: today.orders,
                totalSold: stages.delivered,
                totalRefunds: cur.cancelled,
                balance: balance.debt,
                workersCount,
            },
        });
    } catch (error) {
        next(error);
    }
};
