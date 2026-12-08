import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import { brandIdFromParam, brandPath } from "../services/brand.service.js";

/**
 * Ochiq API: saytdagi «Brendlar» bo'limi.
 *   GET /api/brands?q=&sort=popular|new|az   — sotuvda mahsuloti bor faol brendlar
 *   GET /api/brands/:slug                    — brend sahifasi (12-kip-wear); mahsulotlar: /api/product?brand_id=12
 */

const SORTS = ["popular", "new", "az"] as const;
type Sort = (typeof SORTS)[number];

export const listBrands = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 60) : "";
        const sort: Sort = (SORTS as readonly string[]).includes(String(req.query.sort))
            ? (req.query.sort as Sort)
            : "popular";

        const brands = await prisma.factories.findMany({
            where: {
                status: "ACTIVE",
                products: { some: { status: "PUBLISHED" } },
                ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
            },
            select: {
                id: true,
                name: true,
                logo: true,
                description: true,
                createdAt: true,
                _count: { select: { products: { where: { status: "PUBLISHED" } } } },
                products: {
                    where: { status: "PUBLISHED" },
                    orderBy: { createdAt: "desc" },
                    take: 3,
                    select: { product_images: true },
                },
            },
        });

        // baho: brend mahsulotlariga qoldirilgan sharhlar o'rtachasi
        const ids = brands.map((b) => b.id);
        const ratings = ids.length
            ? await prisma.$queryRaw<{ factory_id: number; avg: number | null; cnt: bigint }[]>`
                SELECT p."factory_id", AVG(r."rating")::float AS avg, COUNT(r."id") AS cnt
                FROM "Reviews" r JOIN "Products" p ON p."id" = r."product_id"
                WHERE p."factory_id" = ANY(${ids}) AND p."status" = 'PUBLISHED'
                GROUP BY p."factory_id"`
            : [];
        const rmap = new Map(ratings.map((r) => [Number(r.factory_id), r]));

        const data = brands.map((b) => {
            const r = rmap.get(b.id);
            return {
                id: b.id,
                slug: brandPath(b),
                name: b.name,
                logo: b.logo,
                description: b.description,
                since: b.createdAt,
                products: b._count.products,
                rating: r?.avg ? Math.round(r.avg * 10) / 10 : null,
                reviews: Number(r?.cnt ?? 0),
                covers: b.products.map((p) => p.product_images?.[0]).filter(Boolean),
            };
        });

        data.sort((a, b) =>
            sort === "az"
                ? a.name.localeCompare(b.name, "uz")
                : sort === "new"
                  ? new Date(b.since).getTime() - new Date(a.since).getTime()
                  : b.products - a.products || (b.rating ?? 0) - (a.rating ?? 0),
        );

        res.setHeader("Cache-Control", "public, max-age=60");
        return res.json({ ok: true, data });
    } catch (error) {
        next(error);
    }
};

export const getBrand = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = brandIdFromParam(String(req.params.slug));
        if (!id) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        const lang = (req as any).languageCode || "uz";

        const b = await prisma.factories.findFirst({
            where: { id, status: "ACTIVE" },
            select: { id: true, name: true, logo: true, description: true, createdAt: true },
        });
        if (!b) return res.status(404).json({ ok: false, message: "Brend topilmadi" });

        const [products, rating] = await Promise.all([
            prisma.products.findMany({
                where: { factory_id: id, status: "PUBLISHED" },
                select: {
                    categories: {
                        select: { id: true, parentId: true, translations: { select: { lang: true, name: true } } },
                    },
                },
            }),
            prisma.reviews.aggregate({
                where: { product: { factory_id: id, status: "PUBLISHED" } },
                _avg: { rating: true },
                _count: { _all: true },
            }),
        ]);

        // kategoriya «chiplari»: brendda nechta mahsulot bor
        const cats = new Map<number, { id: number; name: string; count: number }>();
        for (const p of products) {
            for (const c of p.categories) {
                const name =
                    c.translations.find((t) => t.lang === lang)?.name ||
                    c.translations.find((t) => t.lang === "uz")?.name ||
                    c.translations[0]?.name ||
                    "";
                if (!name) continue;
                const cur = cats.get(c.id) ?? { id: c.id, name, count: 0 };
                cur.count++;
                cats.set(c.id, cur);
            }
        }

        res.setHeader("Cache-Control", "public, max-age=60");
        return res.json({
            ok: true,
            brand: {
                id: b.id,
                slug: brandPath(b),
                name: b.name,
                logo: b.logo,
                description: b.description,
                since: b.createdAt,
                products: products.length,
                rating: rating._avg.rating ? Math.round(rating._avg.rating * 10) / 10 : null,
                reviews: rating._count._all,
                categories: [...cats.values()].sort((x, y) => y.count - x.count).slice(0, 12),
            },
        });
    } catch (error) {
        next(error);
    }
};
