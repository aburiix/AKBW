import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import { recomputePriceTiers } from "../services/priceTier.service.js";
import { isAdminRequest } from "../utils/optionalAdmin.util.js";
import { DEFAULT_THRESHOLDS, effectiveThresholds, validateTiers, type CategoryTierRow } from "../utils/priceTier.util.js";

/**
 * Narx toifalari chegaralari. GET — ochiq (kabinet narx ostida toifani ko'rsatadi);
 * adminga har kategoriyada sotuvdagi mahsulotlar soni toifalar bo'yicha ham qaytadi.
 */
export const getPriceTiers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lang = (req as any).languageCode || "uz";
        const cats = await prisma.categories.findMany({
            select: {
                id: true,
                parentId: true,
                tier_mid_from: true,
                tier_premium_from: true,
                translations: { where: { lang }, select: { name: true } },
            },
            orderBy: { id: "asc" },
        });
        const byId = new Map<number, CategoryTierRow>(cats.map((c) => [c.id, c]));

        let counts = new Map<number, Record<string, number>>();
        if (await isAdminRequest(req)) {
            const rows = await prisma.$queryRaw<{ category_id: number; tier: string | null; n: bigint }[]>`
                SELECT cp."A" AS category_id, p.price_tier::text AS tier, count(*) AS n
                FROM "_CategoriesToProducts" cp JOIN "Products" p ON p.id = cp."B"
                WHERE p.status = 'PUBLISHED'
                GROUP BY 1, 2`;
            for (const r of rows) {
                const m = counts.get(r.category_id) ?? {};
                m[r.tier ?? "NONE"] = Number(r.n);
                counts.set(r.category_id, m);
            }
        }

        return res.json({
            ok: true,
            default: DEFAULT_THRESHOLDS,
            categories: cats.map((c) => {
                const e = effectiveThresholds(c.id, byId);
                return {
                    id: c.id,
                    parentId: c.parentId,
                    name: c.translations[0]?.name ?? `#${c.id}`,
                    tier_mid_from: c.tier_mid_from,
                    tier_premium_from: c.tier_premium_from,
                    effective: { mid: e.mid, premium: e.premium },
                    ...(counts.size ? { counts: counts.get(c.id) ?? {} } : {}),
                };
            }),
        });
    } catch (error) {
        next(error);
    }
};

/** Admin: chegaralarni saqlash (faqat yuborilgan kategoriyalar) va hamma mahsulot toifasini qayta hisoblash */
export const updatePriceTiers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const input: { id: number; tier_mid_from: number | null; tier_premium_from: number | null }[] = req.body.categories;
        const cats = await prisma.categories.findMany({
            select: {
                id: true,
                parentId: true,
                tier_mid_from: true,
                tier_premium_from: true,
                translations: { where: { lang: "uz" }, select: { name: true } },
            },
        });
        const byId = new Map(cats.map((c) => [c.id, { ...c }]));
        for (const r of input) {
            const c = byId.get(r.id);
            if (!c) return res.status(400).json({ ok: false, message: `Kategoriya #${r.id} topilmadi` });
            c.tier_mid_from = r.tier_mid_from;
            c.tier_premium_from = r.tier_premium_from;
        }
        const err = validateTiers([...byId.values()], (id) => byId.get(id)?.translations[0]?.name ?? `#${id}`);
        if (err) return res.status(400).json({ ok: false, message: err });

        await prisma.$transaction(
            input.map((r) =>
                prisma.categories.update({
                    where: { id: r.id },
                    data: { tier_mid_from: r.tier_mid_from, tier_premium_from: r.tier_premium_from },
                }),
            ),
        );
        const changed = await recomputePriceTiers();
        return res.json({ ok: true, message: `Saqlandi. Toifasi özgargan mahsulotlar: ${changed} ta.`, changed });
    } catch (error) {
        next(error);
    }
};
