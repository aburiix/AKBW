import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import { removeProductPost, updateProductPost } from "../services/channel.service.js";
import { saveStock, stockRows, totalAvailable, viewOf } from "../services/stock.service.js";
import { validateStockInput, type StockRow } from "../utils/stock.util.js";
import { resolveAudience } from "../services/audience.service.js";
import { sortAges } from "../utils/audience.util.js";
import { computeTier, refreshTier } from "../services/priceTier.service.js";

/**
 * Brend (Factories) kabineti: o'z mahsulotlari.
 * Yangi mahsulot DRAFT («Kutishda») bo'lib saqlanadi — admin tasdiqlamaguncha saytda ko'rinmaydi.
 * Sotuvdagi mahsulotda faqat narx/chegirma o'zgarsa — sotuvda qoladi; nom, rasm, kategoriya va h.k.
 * o'zgarsa — qayta tekshiruvga (DRAFT) qaytadi.
 */

const factoryIdOf = (req: Request) => Number((req as any).factoryId ?? req.user);

const include = (lang: string) => ({
    categories: { select: { id: true, translations: { where: { lang }, select: { name: true } } } },
    sizes: { select: { id: true, translations: { where: { lang }, select: { name: true } } } },
    colors: { select: { id: true, translations: { where: { lang }, select: { name: true } } } },
    translations: { select: { lang: true, name: true, description: true } },
    _count: { select: { orderItems: true } },
});

/** Qoldiq bilan: stock — variantlar (kiritilgan, sotilgan, mavjud), stock_total — jami mavjud (null — kiritilmagan) */
const withStock = (p: any, rows?: StockRow[]) => ({ ...shape(p), stock: viewOf(rows), stock_total: totalAvailable(rows) });

const shape = (p: any) => ({
    id: p.id,
    price: p.price,
    discount: p.discount,
    product_images: p.product_images,
    weight: p.weight,
    volume_x: p.volume_x,
    volume_y: p.volume_y,
    volume_z: p.volume_z,
    gender: p.gender ?? null,
    age_groups: p.age_groups ?? [],
    price_tier: p.price_tier ?? null,
    // PUBLISHED — sotuvda; DRAFT + sabab — rad etilgan; DRAFT — tekshiruvda
    status: p.status === "PUBLISHED" ? "PUBLISHED" : p.reject_reason ? "REJECTED" : "PENDING",
    reject_reason: p.reject_reason,
    translations: p.translations,
    name: p.translations.find((t: any) => t.lang === "uz")?.name || p.translations[0]?.name || "",
    categories: p.categories.map((c: any) => ({ id: c.id, name: c.translations[0]?.name || "" })),
    sizes: p.sizes.map((s: any) => ({ id: s.id, name: s.translations[0]?.name || "" })),
    colors: p.colors.map((c: any) => ({ id: c.id, name: c.translations[0]?.name || "" })),
    orders_count: p._count?.orderItems ?? 0,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
});

/** Berilgan id'lar bazada borligini tekshiradi; bittasi ham yo'q bo'lsa — xato matni */
async function checkRefs(body: any): Promise<string | null> {
    const [cats, sizes, colors] = await Promise.all([
        body.categories ? prisma.categories.count({ where: { id: { in: body.categories } } }) : null,
        body.sizes ? prisma.sizes.count({ where: { id: { in: body.sizes } } }) : null,
        body.colors ? prisma.colors.count({ where: { id: { in: body.colors } } }) : null,
    ]);
    if (cats !== null && cats !== new Set(body.categories).size) return "Kategoriya topilmadi";
    if (sizes !== null && sizes !== new Set(body.sizes).size) return "Ölçam topilmadi";
    if (colors !== null && colors !== new Set(body.colors).size) return "Rang topilmadi";
    return null;
}

/** Bo'sh tarjimalar (ru/en to'ldirilmagan) saqlanmaydi */
const cleanTranslations = (t: any[]) =>
    t
        .map((x) => ({ lang: x.lang, name: String(x.name ?? "").trim(), description: String(x.description ?? "").trim() }))
        .filter((x) => x.name);

/** Yangi mahsulot haqida adminga Telegram xabar (sozlanmagan bo'lsa jim) */
async function notifyAdmin(text: string) {
    const token = process.env.CONTACT_TELEGRAM_TOKEN;
    const chatId = process.env.CONTACT_TELEGRAM_ID;
    if (!token || !chatId) return;
    try {
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text }),
            signal: AbortSignal.timeout(8000),
        });
    } catch {
        // xabar ketmasa ham mahsulot saqlangan
    }
}

export const listFactoryProducts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const factoryId = factoryIdOf(req);
        const lang = (req as any).languageCode || "uz";
        const products = await prisma.products.findMany({
            where: { factory_id: factoryId },
            include: include(lang),
            orderBy: { createdAt: "desc" },
        });
        const stock = await stockRows(products.map((p) => p.id));
        const data = products.map((p) => withStock(p, stock.get(p.id)));
        const counts = {
            all: data.length,
            published: data.filter((p) => p.status === "PUBLISHED").length,
            pending: data.filter((p) => p.status === "PENDING").length,
            rejected: data.filter((p) => p.status === "REJECTED").length,
        };
        return res.json({ ok: true, data, counts });
    } catch (error) {
        next(error);
    }
};

export const getFactoryProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lang = (req as any).languageCode || "uz";
        const p = await prisma.products.findFirst({
            where: { id: Number(req.params.id), factory_id: factoryIdOf(req) },
            include: include(lang),
        });
        if (!p) return res.status(404).json({ ok: false, message: "Mahsulot topilmadi" });
        const stock = await stockRows([p.id]);
        return res.json({ ok: true, data: withStock(p, stock.get(p.id)) });
    } catch (error) {
        next(error);
    }
};

export const createFactoryProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const factoryId = factoryIdOf(req);
        const lang = (req as any).languageCode || "uz";
        const b = req.body;
        const refErr = await checkRefs(b);
        if (refErr) return res.status(400).json({ ok: false, message: refErr });

        const stockErr = validateStockInput(b.stock ?? [], b.sizes, b.colors);
        if (stockErr) return res.status(400).json({ ok: false, message: stockErr });

        const translations = cleanTranslations(b.translations);
        const audience = await resolveAudience(b.categories, { gender: b.gender, age_groups: b.age_groups });
        const p = await prisma.products.create({
            data: {
                price: b.price,
                discount: b.discount ?? 0,
                product_images: b.product_images,
                weight: b.weight,
                volume_x: b.volume_x ?? 0,
                volume_y: b.volume_y ?? 0,
                volume_z: b.volume_z ?? 0,
                type: "FACTORY",
                factory_id: factoryId,
                actual_product_link: "",
                status: "DRAFT",
                gender: audience.gender,
                age_groups: audience.age_groups,
                price_tier: await computeTier(b.price, b.categories),
                categories: { connect: b.categories.map((id: number) => ({ id })) },
                sizes: { connect: b.sizes.map((id: number) => ({ id })) },
                colors: { connect: b.colors.map((id: number) => ({ id })) },
                translations: { create: translations },
            },
            include: { ...include(lang), factory: { select: { name: true } } },
        });

        await saveStock(p.id, b.stock);
        const stock = await stockRows([p.id]);

        void notifyAdmin(
            `🛍 Yangi mahsulot tekshiruvga #${p.id}\nBrend: ${p.factory?.name ?? factoryId}\nNomi: ${translations[0]?.name}\nNarx: ${p.price.toLocaleString("ru-RU")} so'm\n\nAdmin → Mahsulotlar → «Kutishda».`,
        );

        return res.status(201).json({
            ok: true,
            message: "Mahsulot tekşiruvga yuborildi. Admin tasdiqlagaç saytda çiqadi.",
            data: withStock(p, stock.get(p.id)),
        });
    } catch (error) {
        next(error);
    }
};

const PRICE_ONLY_KEYS = new Set(["price", "discount"]);

export const updateFactoryProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const factoryId = factoryIdOf(req);
        const lang = (req as any).languageCode || "uz";
        const id = Number(req.params.id);
        const b = req.body;

        const current = await prisma.products.findFirst({ where: { id, factory_id: factoryId } });
        if (!current) return res.status(404).json({ ok: false, message: "Mahsulot topilmadi" });

        const refErr = await checkRefs(b);
        if (refErr) return res.status(400).json({ ok: false, message: refErr });

        const keys = Object.keys(b);
        const priceOnly = keys.length > 0 && keys.every((k) => PRICE_ONLY_KEYS.has(k));
        const wasPublished = current.status === "PUBLISHED";
        // narx/chegirmadan boshqa narsa o'zgarsa — qayta tekshiruvga
        const backToReview = !priceOnly;

        const data: any = {};
        for (const k of ["price", "discount", "product_images", "weight", "volume_x", "volume_y", "volume_z", "gender"]) {
            if (b[k] !== undefined) data[k] = b[k];
        }
        if (b.age_groups) data.age_groups = sortAges(b.age_groups);
        if (b.categories) data.categories = { set: b.categories.map((x: number) => ({ id: x })) };
        if (b.sizes) data.sizes = { set: b.sizes.map((x: number) => ({ id: x })) };
        if (b.colors) data.colors = { set: b.colors.map((x: number) => ({ id: x })) };
        if (b.translations) data.translations = { deleteMany: {}, create: cleanTranslations(b.translations) };
        if (backToReview) {
            data.status = "DRAFT";
            data.reject_reason = null;
        }

        const p = await prisma.products.update({
            where: { id },
            data,
            include: { ...include(lang), factory: { select: { name: true } } },
        });

        // narx yoki kategoriya o'zgarsa — toifa qayta hisoblanadi
        if (b.price !== undefined || b.categories) {
            await refreshTier(id);
            const t = await prisma.products.findUnique({ where: { id }, select: { price_tier: true } });
            (p as any).price_tier = t?.price_tier ?? null;
        }

        if (b.sizes || b.colors) {
            // olib tashlangan o'lcham/rangning qoldig'i o'chadi (yangi qo'shilganini sotuvchi «Qoldiq» da kiritadi)
            const sizes = p.sizes.map((s: any) => s.id);
            const colors = p.colors.map((c: any) => c.id);
            await prisma.productStock.deleteMany({
                where: {
                    productId: id,
                    OR: [
                        { sizeId: { notIn: sizes.length ? sizes : [-1] } },
                        { colorId: { notIn: colors.length ? colors : [-1] } },
                    ],
                },
            });
        }

        if (wasPublished && backToReview) {
            // saytdan olindi — kanal posti ham olib tashlanadi (admin qayta tasdiqlaganda yangidan chiqadi)
            await removeProductPost(id).catch(() => {});
        } else if (wasPublished && p.channel_message_id) {
            await updateProductPost(id).catch(() => false);
        }

        if (backToReview) {
            void notifyAdmin(
                `✏️ Mahsulot tahrirlandi, qayta tekshiruvga #${p.id}\nBrend: ${p.factory?.name ?? factoryId}\nNomi: ${shape(p).name}\n\nAdmin → Mahsulotlar → «Kutishda».`,
            );
        }

        return res.json({
            ok: true,
            message: backToReview
                ? wasPublished
                    ? "Saqlandi. Özgarişlar admin tekşiruvidan keyin saytda çiqadi (şu vaqtgaça mahsulot sotuvda emas)."
                    : "Saqlandi va qayta tekşiruvga yuborildi."
                : "Narx yangilandi.",
            data: withStock(p, (await stockRows([id])).get(id)),
        });
    } catch (error) {
        next(error);
    }
};

export const deleteFactoryProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const p = await prisma.products.findFirst({
            where: { id, factory_id: factoryIdOf(req) },
            include: { _count: { select: { orderItems: true } } },
        });
        if (!p) return res.status(404).json({ ok: false, message: "Mahsulot topilmadi" });
        // buyurtma tarixi buzilmasin
        if (p._count.orderItems > 0) {
            return res.status(409).json({
                ok: false,
                message: "Bu mahsulotga buyurtmalar bor — öçirib bölmaydi. Sotuvdan oliş uçun admin bilan boğlaning.",
            });
        }
        await removeProductPost(id).catch(() => {});
        await prisma.$transaction([
            prisma.productTranslations.deleteMany({ where: { productId: id } }),
            prisma.reviews.deleteMany({ where: { product_id: id } }),
            prisma.products.delete({ where: { id } }),
        ]);
        return res.json({ ok: true, message: "Mahsulot öçirildi" });
    } catch (error) {
        next(error);
    }
};

/**
 * Qoldiqni yangilash (hozir nechta bor). Mahsulot qayta tekshiruvga ketmaydi.
 * O'zgarmagan variant tegilmaydi — undan keyingi sotuvlar hisobi saqlanadi.
 */
export const updateFactoryProductStock = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const lang = (req as any).languageCode || "uz";
        const p = await prisma.products.findFirst({ where: { id, factory_id: factoryIdOf(req) }, include: include(lang) });
        if (!p) return res.status(404).json({ ok: false, message: "Mahsulot topilmadi" });
        const err = validateStockInput(req.body.stock ?? [], p.sizes.map((s) => s.id), p.colors.map((c) => c.id));
        if (err) return res.status(400).json({ ok: false, message: err });
        await saveStock(id, req.body.stock);
        const stock = await stockRows([id]);
        return res.json({ ok: true, message: "Qoldiq saqlandi", data: withStock(p, stock.get(id)) });
    } catch (error) {
        next(error);
    }
};

