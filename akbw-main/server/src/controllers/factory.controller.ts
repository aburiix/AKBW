import { syncFactoryToSheet } from "../services/sheetsSync.service.js";
import { issueCredentials, type IssuedCredentials } from "../services/factoryCredentials.service.js";
import { prisma } from "../db/client.js";
import { getFactoryBalance } from "../services/factoryBalance.service.js";
import { factoriesWorkbook } from "../services/factoryExport.service.js";
import { maskPassport, decryptPii } from "../utils/pii.util.js";
import logger from "../utils/loggers.js";
import bcrypt from "bcryptjs";
import { forgetFactoryStatus } from "../utils/factoryStatus.util.js";
import jwt from "jsonwebtoken"
import type {
    Request,
    Response,
    NextFunction
} from "express";

export const createFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const {
            name: name = "",
            payment_type: payment_type = "MONTH",
            phone: phone = "",
            address: address = "",
            bts_region_code: bts_region_code = "",
            bts_city_code: bts_city_code = "",
            bts_branch_code: bts_branch_code = "",
            login: login = "",
            password: password = "",
            bank_name: bank_name = "",
            bank_account: bank_account = "",
            bank_mfo: bank_mfo = "",
            bank_inn: bank_inn = "",
            commission_percent,
            legal_type
        } = req.body;

        const existingFactory = await prisma.factories.findUnique({
            where: { login }
        });

        if (existingFactory) {
            return res.status(400).json({ message: "Zavod login allaqachon mavjud", ok: false });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const factory = await prisma.factories.create({
            data: {
                login,
                password: hashedPassword,
                name,
                phone,
                address,
                bts_region_code,
                bts_city_code,
                bts_branch_code,
                bank_name,
                bank_account,
                bank_mfo,
                bank_inn,
                payment_type,
                // undefined bo'lsa bazadagi standart (5%) qo'yiladi
                commission_percent,
                legal_type
            }
        });

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined");
        }

        const token = jwt.sign({ id: factory.id, role: "factory" }, jwtSecret, { expiresIn: "30d" });


        syncFactoryToSheet(factory.id);
        return res.status(201).json({
            token,
            message: "Zavod muvaffaqiyatli ro‘yxatdan o‘tdi",
            ok: true,
            factory: {
                id: factory.id,
                name: factory.name,
                login: factory.login
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getAllFactories = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const factories = await prisma.factories.findMany({
            // yangi arizalar (PENDING) ro'yxat boshida
            orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
            omit: { password: true, passport: false },
            // Umumiy köriniş uçun: nechta mahsulot / ishchi
            include: { _count: { select: { products: true, workers: true } } },
        });
        // pasport ro'yxatda faqat niqoblangan (AA*****67); to'liq — Excel eksportda
        const data = factories.map(({ passport, ...f }) => ({ ...f, passport_masked: maskPassport(decryptPii(passport)) }));
        res.status(200).json({ ok: true, data });
    } catch (error) {
        next(error);
    }
};

/** Admin: brend arizasini tasdiqlash / rad etish / bloklash */
export const setFactoryStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const status = String(req.body.status) as "PENDING" | "ACTIVE" | "REJECTED" | "BLOCKED";
        const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";

        const current = await prisma.factories.findUnique({ where: { id }, select: { id: true, status: true } });
        if (!current) return res.status(404).json({ ok: false, message: "Brend topilmadi" });

        let factory = await prisma.factories.update({
            where: { id },
            data: {
                status,
                // sabab faqat rad etish / bloklashda saqlanadi
                reject_reason: status === "REJECTED" || status === "BLOCKED" ? reason || null : null,
            },
            omit: { password: true },
        });
        forgetFactoryStatus(id); // bloklansa eski token darhol ishlamay qoladi

        // Ariza tasdiqlandi → login-parol yaratilib brend telefoniga SMS bilan ketadi
        // (bloklangan brendni qayta faollashtirishda parol o'zgarmaydi)
        let credentials: IssuedCredentials | undefined;
        if (status === "ACTIVE" && (current.status === "PENDING" || current.status === "REJECTED")) {
            credentials = await issueCredentials(id);
            factory = (await prisma.factories.findUnique({ where: { id }, omit: { password: true } })) ?? factory;
        }

        syncFactoryToSheet(id);
        res.status(200).json({ ok: true, factory, credentials });
    } catch (error) {
        next(error);
    }
};

export const updateFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { 
            name,
            payment_type,
            phone,
            address,
            bts_region_code,
            bts_city_code,
            bts_branch_code,
            login,
            password,
            bank_name,
            bank_account,
            bank_mfo,
            bank_inn,
            commission_percent,
            legal_type
         } = req.body;

        const data: any = {
            name,
            phone,
            address,
            bts_region_code,
            bts_city_code,
            bts_branch_code,
            payment_type,
            login,
            bank_name,
            bank_account,
            bank_mfo,
            bank_inn,
            commission_percent,
            legal_type
        };

        if (password) {
            data.password = await bcrypt.hash(password, 10);
        }

        // Komissiya o'zgarsa — tarixga yoziladi: yangi stavka bundan keyin qo'shilgan mahsulotlarga,
        // eskilariga qo'shilgan kundagi stavka qoladi (shartnoma 5.8–5.9)
        const factoryId = Number(id);
        const current = await prisma.factories.findUnique({
            where: { id: factoryId },
            select: { commission_percent: true, _count: { select: { commission_rates: true } } },
        });
        if (!current) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        const newRate = commission_percent === undefined ? undefined : Number(commission_percent);
        const rateChanged = newRate !== undefined && newRate !== current.commission_percent;
        const admin = (req as any).admin as { name?: string; lastName?: string } | undefined;
        const adminName = admin ? [admin.name, admin.lastName].filter(Boolean).join(" ") || null : null;

        const factory = await prisma.$transaction(async (tx) => {
            if (rateChanged) {
                if (current._count.commission_rates === 0) {
                    // tarix bo'sh: eski stavka avvalgi barcha mahsulotlar uchun saqlanadi
                    await tx.factoryCommissionRates.create({
                        data: {
                            factory_id: factoryId,
                            percent: current.commission_percent,
                            effective_from: new Date(0),
                            admin_name: "boshlang'ich",
                        },
                    });
                }
                await tx.factoryCommissionRates.create({
                    data: { factory_id: factoryId, percent: newRate, admin_name: adminName },
                });
            }
            return tx.factories.update({ where: { id: factoryId }, data });
        });

        syncFactoryToSheet(factory.id);
        res.status(200).json({ ok: true, factory });
    } catch (error) {
        next(error);
    }
};

export const deleteFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        await prisma.factories.delete({
            where: { id: Number(id) }
        });

        res.status(200).json({ ok: true, message: "Factory deleted successfully" });
    } catch (error) {
        next(error);
    }
};

/** Admin: login-parolni qayta yaratib SMS bilan yuborish (brend unutgan / SMS kelmagan) */
export const resendFactoryCredentials = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const f = await prisma.factories.findUnique({ where: { id }, select: { status: true } });
        if (!f) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        if (f.status !== "ACTIVE") return res.status(409).json({ ok: false, message: "Avval arizani tasdiqlang" });
        const credentials = await issueCredentials(id);
        syncFactoryToSheet(id);
        res.json({ ok: true, credentials });
    } catch (error) {
        next(error);
    }
};

/**
 * Admin: verifikatsiya — komissiya shartnomasi Didoxda imzolandi (yoki bekor).
 * Imzolanmagan brend mahsulotini sotuvga chiqarib bo'lmaydi (import.service publishDraft).
 */
export const setFactoryContract = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const exists = await prisma.factories.findUnique({ where: { id }, select: { id: true } });
        if (!exists) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        const signed = req.body.signed === true;
        const number = typeof req.body.number === "string" ? req.body.number.trim() : "";
        const factory = await prisma.factories.update({
            where: { id },
            data: signed
                ? { contract_signed_at: req.body.signed_at ? new Date(req.body.signed_at) : new Date(), contract_number: number || null }
                : { contract_signed_at: null, contract_number: null },
            omit: { password: true },
        });
        syncFactoryToSheet(id);
        res.json({ ok: true, factory });
    } catch (error) {
        next(error);
    }
};


/** Admin: barcha hamkorlar Excel fayl (doim joriy holat). Har bir yuklab olish logga yoziladi. */
export const exportFactoriesExcel = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const buf = await factoriesWorkbook();
        logger.info(`Hamkorlar Excel eksport qilindi (IP ${req.ip})`);
        const stamp = new Date().toISOString().slice(0, 10);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="akbw-hamkorlar-${stamp}.xlsx"`);
        res.setHeader("Cache-Control", "no-store");
        res.send(buf);
    } catch (error) {
        next(error);
    }
};

/**
 * Admin: bitta sotuvçining töliq profili — rekvizitlar, roziliklar, şartnoma, balans, mahsulotlar, buyurtmalar.
 * Pasport — niqoblangan (töliq — faqat Excel da).
 */
export const getFactoryProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, message: "Notoğri ID" });
        const f = await prisma.factories.findUnique({
            where: { id },
            omit: { passport: false },
            include: {
                commission_rates: { orderBy: { effective_from: "desc" } },
                _count: { select: { workers: true, shipments: true } },
            },
        });
        if (!f) return res.status(404).json({ ok: false, message: "Sotuvçi topilmadi" });

        const [products, items, balance, payouts] = await Promise.all([
            prisma.products.findMany({
                where: { factory_id: id },
                orderBy: { createdAt: "desc" },
                select: {
                    id: true, price: true, discount: true, status: true, reject_reason: true, product_images: true, createdAt: true, updatedAt: true,
                    translations: { select: { name: true, lang: true } },
                    stock: { select: { quantity: true } },
                    orderItems: { select: { quantity: true } },
                },
            }),
            prisma.orderItem.findMany({
                where: { product: { factory_id: id } },
                orderBy: { createdAt: "desc" },
                take: 30,
                select: {
                    id: true, orderId: true, quantity: true, price: true, state: true, createdAt: true,
                    order: { select: { state: true } },
                    product: { select: { id: true, translations: { select: { name: true, lang: true } } } },
                    size: { select: { translations: { select: { name: true, lang: true } } } },
                    color: { select: { translations: { select: { name: true, lang: true } } } },
                },
            }),
            getFactoryBalance(id),
            prisma.factoryPayouts.findMany({ where: { factory_id: id }, orderBy: { paid_at: "desc" }, take: 10 }),
        ]);

        const nameOf = (t: { name: string; lang: string }[]) => (t.find((x) => x.lang === "uz") ?? t[0])?.name ?? "—";
        const agg = await prisma.orderItem.aggregate({
            where: { product: { factory_id: id } },
            _sum: { quantity: true },
            _count: { _all: true },
        });
        const orders = await prisma.orderItem.findMany({
            where: { product: { factory_id: id } },
            distinct: ["orderId"],
            select: { orderId: true },
        });

        // Faoliyat: barça buyurtma qatorlari (sana, soni, narx, buyurtma holati) — oylik grafik va bekor qilinganlar uçun
        const allItems = await prisma.orderItem.findMany({
            where: { product: { factory_id: id } },
            orderBy: { createdAt: "desc" },
            select: {
                orderId: true, quantity: true, price: true, createdAt: true,
                order: { select: { state: true } },
                product: { select: { translations: { select: { name: true, lang: true } } } },
            },
        });
        const live = allItems.filter((i) => i.order.state !== "CANCELLED");
        const cancelledItems = allItems.filter((i) => i.order.state === "CANCELLED");
        const stockOf = (p: (typeof products)[number]) => p.stock.reduce((a, x) => a + x.quantity, 0);
        // Sotuvda = çop etilgan va (qoldiq kuzatilmaydi yoki qoldiq bor)
        const onSale = products.filter((p) => p.status === "PUBLISHED" && (p.stock.length === 0 || stockOf(p) > 0));
        const outOfStock = products.filter((p) => p.status === "PUBLISHED" && p.stock.length > 0 && stockOf(p) === 0);
        const returned = products.filter((p) => p.status === "DRAFT" && p.reject_reason);
        const waiting = products.filter((p) => p.status === "DRAFT" && !p.reject_reason);

        // Oxirgi 12 oy: har oyda sotilgan dona va savdo (bekor qilinganlarsiz), Toşkent vaqti
        const monthKey = (d: Date) => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 7);
        const now = new Date();
        const months: { month: string; items: number; revenue: number; orders: number }[] = [];
        for (let k = 11; k >= 0; k--) {
            const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 15));
            months.push({ month: d.toISOString().slice(0, 7), items: 0, revenue: 0, orders: 0 });
        }
        const seen = new Map<string, Set<number>>();
        for (const i of live) {
            const m = months.find((x) => x.month === monthKey(i.createdAt));
            if (!m) continue;
            m.items += i.quantity;
            m.revenue += i.price * i.quantity;
            if (!seen.has(m.month)) seen.set(m.month, new Set());
            seen.get(m.month)!.add(i.orderId);
        }
        for (const m of months) m.orders = seen.get(m.month)?.size ?? 0;

        const productDates = products.map((p) => p.createdAt.getTime());

        const { passport, tg_link_code, commission_rates, _count, ...rest } = f;
        return res.json({
            ok: true,
            factory: {
                ...rest,
                passport_masked: maskPassport(decryptPii(passport)),
                telegram_linked: !!tg_link_code,
                workers_count: _count.workers,
                shipments_count: _count.shipments,
                commission_rates,
            },
            stats: {
                products: products.length,
                published: products.filter((p) => p.status === "PUBLISHED").length,
                stock_units: products.reduce((s, p) => s + p.stock.reduce((a, x) => a + x.quantity, 0), 0),
                orders: orders.length,
                items_sold: agg._sum.quantity ?? 0,
                last_order_at: items[0]?.createdAt ?? null,
                on_sale: onSale.length,
                waiting: waiting.length,
                returned: returned.length,
                out_of_stock: outOfStock.length,
                revenue: live.reduce((a, i) => a + i.price * i.quantity, 0),
                cancelled_orders: new Set(cancelledItems.map((i) => i.orderId)).size,
                cancelled_items: cancelledItems.reduce((a, i) => a + i.quantity, 0),
            },
            activity: {
                registered_at: f.createdAt,
                contract_signed_at: f.contract_signed_at ?? null,
                first_product_at: productDates.length ? new Date(Math.min(...productDates)) : null,
                last_product_at: productDates.length ? new Date(Math.max(...productDates)) : null,
                first_order_at: allItems.at(-1)?.createdAt ?? null,
                last_order_at: allItems[0]?.createdAt ?? null,
                months,
            },
            cancelled: cancelledItems.slice(0, 20).map((i) => ({
                orderId: i.orderId,
                createdAt: i.createdAt,
                product: nameOf(i.product.translations),
                quantity: i.quantity,
                price: i.price,
            })),
            balance,
            payouts,
            products: products.map((p) => ({
                id: p.id,
                name: nameOf(p.translations),
                image: p.product_images[0] ?? null,
                price: p.price,
                discount: p.discount,
                status: p.status,
                reject_reason: p.reject_reason,
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
                stock_tracked: p.stock.length > 0,
                stock: p.stock.reduce((a, x) => a + x.quantity, 0),
                sold: p.orderItems.reduce((a, x) => a + x.quantity, 0),
            })),
            recent_items: items.map((i) => ({
                id: i.id,
                orderId: i.orderId,
                createdAt: i.createdAt,
                product_id: i.product.id,
                product: nameOf(i.product.translations),
                size: i.size ? nameOf(i.size.translations) : null,
                color: i.color ? nameOf(i.color.translations) : null,
                quantity: i.quantity,
                price: i.price,
                item_state: i.state,
                order_state: i.order.state,
            })),
        });
    } catch (error) {
        next(error);
    }
};
