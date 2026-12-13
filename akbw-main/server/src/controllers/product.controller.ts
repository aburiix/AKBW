import { stockRows, totalAvailable, viewOf } from "../services/stock.service.js";
import { pushNewProduct } from "../services/push.service.js";
import type { StockRow } from "../utils/stock.util.js";
import { BRAND_SELECT, publicBrand } from "../services/brand.service.js";
import type {
    NextFunction,
    Request,
    Response
} from "express";
import {
    prisma
} from "../db/client.js";
import BaseError from "../errors/base.errors.js";
import type { Prisma } from "../generated/prisma/client/index.js";
import { ChannelError, isChannelEnabled, publishProduct, removeProductPost, updateProductPost } from "../services/channel.service.js";
import { isAdminRequest } from "../utils/optionalAdmin.util.js";
import { toPublicProduct } from "../utils/productText.util.js";
import { resolveAudience } from "../services/audience.service.js";
import { ageFilter, genderFilter, sortAges } from "../utils/audience.util.js";
import { computeTier, recomputePriceTiers, refreshTier } from "../services/priceTier.service.js";
import { tierFilter } from "../utils/priceTier.util.js";

const localizeCategory = (c: any, lang: string) => ({
    ...c,
    name: c.translations?.find((t: any) => t.lang === lang)?.name || "",
    translations: undefined,
    parentId: c.parentId
});

const localizeSize = (s: any, lang: string) => ({
    ...s,
    name: s.translations?.find((t: any) => t.lang === lang)?.name || "",
    translations: undefined
});


const localizeColor = (c: any, lang: string) => ({
    ...c,
    name: c.translations?.find((t: any) => t.lang === lang)?.name || "",
    translations: undefined
});


/** Tanlangan tildagi tarjima; bo'lmasa o'zbekcha, u ham bo'lmasa birinchisi (ru/en'da nom bo'sh qolmasin) */
const pickTranslation = (translations: any[] | undefined, lang: string) =>
    translations?.find((t: any) => t.lang === lang && t.name?.trim()) ||
    translations?.find((t: any) => t.lang === "uz" && t.name?.trim()) ||
    translations?.find((t: any) => t.name?.trim());

const localizeProduct = (p: any, lang: string) => ({
    ...p,
    name: pickTranslation(p.translations, lang)?.name || "",
    description: pickTranslation(p.translations, lang)?.description || "",
    translations: undefined,
    categories: p.categories?.map((c: any) => localizeCategory(c, lang)),
    sizes: p.sizes?.map((s: any) => localizeSize(s, lang)),
    colors: p.colors?.map((c: any) => localizeColor(c, lang)),
    rating: p.reviews?.reduce((acc: any, review: any) => acc + review.rating, 0) / p.reviews?.length,
});

/**
 * Qoldiq maydonlari: stock — [{sizeId, colorId, available}] (mijoz shu bilan tugagan o'lcham/rangni o'chiradi),
 * in_stock — biror variant bormi (null — qoldiq kuzatilmaydi). Admin sotilganini ham ko'radi.
 */
function stockFields(rows: StockRow[] | undefined, isAdmin: boolean) {
    const total = totalAvailable(rows);
    const view = viewOf(rows);
    return {
        stock: isAdmin ? view : view.map(({ sizeId, colorId, available }) => ({ sizeId, colorId, available })),
        in_stock: total === null ? null : total > 0,
    };
}

export const getProducts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { q, category_id, color_id, size_id, min_price, max_price, sortBy, sortOrder, page = 1, limit = 10 } = req.query;
        const languageCode = (req as any).languageCode || 'uz';

        const where: any = { AND: [] };

        // Qoralamalar faqat adminga (admin panel ?status=DRAFT yoki ?status=ALL bilan so'raydi)
        const wantStatus = String((req.query as any).status ?? "").toUpperCase();
        // admin bo'lmasa javobdan yetkazib beruvchi havolasi va manba narxi olib tashlanadi
        const isAdmin = await isAdminRequest(req);
        if (wantStatus && wantStatus !== "PUBLISHED" && isAdmin) {
            // «Kutishda» — tekshirilmagan; «Rad etilgan» — brend mahsuloti sabab bilan qaytarilgan
            if (wantStatus === "DRAFT") where.AND.push({ status: "DRAFT", reject_reason: null });
            if (wantStatus === "REJECTED") where.AND.push({ status: "DRAFT", reject_reason: { not: null } });
        } else {
            where.AND.push({ status: "PUBLISHED" });
        }

        if (q) {
            where.AND.push({
                translations: {
                    some: {
                        name: { contains: q as string, mode: 'insensitive' }
                    }
                }
            });
        }

        if (category_id && (category_id as string).length > 0) {
            const categoryIds = (category_id as string).split(',').map(Number);

            const getAllChildIds = async (ids: number[]): Promise<number[]> => {
                const children = await prisma.categories.findMany({
                    where: { parentId: { in: ids } },
                    select: { id: true }
                });
                if (children.length === 0) return ids;
                const childIds = children.map(c => c.id);
                const nestedChildIds = await getAllChildIds(childIds);
                return [...ids, ...nestedChildIds];
            };

            const allCategoryIds = await getAllChildIds(categoryIds);
            const uniqueCategoryIds = Array.from(new Set(allCategoryIds));

            where.AND.push({
                categories: {
                    some: {
                        id: { in: uniqueCategoryIds }
                    }
                }
            });
        };

        if (color_id && (color_id as string).length > 0) {
            const colorIds = (color_id as string).split(',').map(Number);
            where.AND.push({
                colors: {
                    some: {
                        id: { in: colorIds }
                    }
                }
            });
        }

        if (size_id && (size_id as string).length > 0) {
            const sizeIds = (size_id as string).split(',').map(Number);
            where.AND.push({
                sizes: {
                    some: {
                        id: { in: sizeIds }
                    }
                }
            });
        }

        // Kim uchun: ?gender=FEMALE (uniseks ham chiqadi), ?age_group=KID,TEEN
        const genders = genderFilter((req.query as any).gender);
        if (genders) where.AND.push({ gender: { in: genders } });
        const ages = ageFilter((req.query as any).age_group);
        if (ages) where.AND.push({ age_groups: { hasSome: ages } });
        // Narx toifasi: ?price_tier=BUDGET,MID
        const tiers = tierFilter((req.query as any).price_tier);
        if (tiers) where.AND.push({ price_tier: { in: tiers } });

        // Admin «AKBW Mahsulotlari»: ?owner=akbw — faqat AKBW'ning özi (brendsiz) mahsulotlari
        if ((req.query as any).owner === "akbw") where.AND.push({ factory_id: null });

        // Brend sahifasi: faqat shu brend (faol bo'lsa) mahsulotlari
        const brandId = Number((req.query as any).brand_id);
        if (Number.isInteger(brandId) && brandId > 0) {
            where.AND.push({ factory_id: brandId, factory: { status: "ACTIVE" } });
        }

        if (min_price || max_price) {
            const priceFilter: any = {};
            if (min_price) priceFilter.gte = Number(min_price);
            if (max_price) priceFilter.lte = Number(max_price);
            where.AND.push({ price: priceFilter });
        }

        // limit 1..100: ?limit=1000000 bilan butun bazani bir so'rovda tortib bo'lmasin
        const take = Math.min(Math.max(Math.trunc(Number(limit)) || 10, 1), 100);
        const pageNum = Math.max(Math.trunc(Number(page)) || 1, 1);
        const skip = (pageNum - 1) * take;

        const orderBy: any = {};
        if (sortBy) {
            orderBy[sortBy as string] = sortOrder === 'desc' ? 'desc' : 'asc';
        } else {
            orderBy.createdAt = 'desc';
        }

        const [products, total] = await Promise.all([
            prisma.products.findMany({
                where,
                include: {
                    categories: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    sizes: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    colors: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    translations: true,
                    reviews: true,
                    factory: { select: BRAND_SELECT },
                },
                orderBy,
                skip,
                take,
            }),
            prisma.products.count({ where })
        ]);

        // qoldiq: in_stock — false bo'lsa hamma variant tugagan; null — qoldiq kuzatilmaydi
        const stock = await stockRows(products.map((p) => p.id));
        return res.status(200).json({
            data: products.map(p => {
                const lp = { ...localizeProduct(p, languageCode), ...stockFields(stock.get(p.id), isAdmin) };
                if (isAdmin) return lp;
                // mijozga faqat brend (id, nom, slug, logotip) — rekvizit/login emas
                return toPublicProduct({ ...lp, brand: publicBrand(p.factory), factory: undefined });
            }),
            meta: {
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take)
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getProductById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const languageCode = (req as any).languageCode || 'uz';

        const product = await prisma.products.findUnique({
            where: { id: Number(id) },
            include: {
                categories: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                sizes: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                colors: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                translations: true,
                reviews: true,
                factory: { select: BRAND_SELECT },
            }
        });

        // qoralama mahsulot sahifasi faqat adminga ochiladi
        const isAdmin = product ? await isAdminRequest(req) : false;
        if (!product || (product.status === "DRAFT" && !isAdmin)) {
            return res.status(404).json({ message: "Product not found" });
        }
        const stock = await stockRows([product.id]);
        const lp = { ...localizeProduct(product, languageCode), ...stockFields(stock.get(product.id), isAdmin) };
        return res.status(200).json(
            isAdmin ? lp : toPublicProduct({ ...lp, brand: publicBrand(product.factory), factory: undefined }),
        );
    } catch (error) {
        next(error);
    }
};

export const createProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { price, product_images, categories, sizes, colors, translations, discount, type, factory_id, weight, volume_x, volume_y, volume_z, actual_product_link, gender, age_groups } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        // Shartnoma imzolamagan brend mahsuloti sotuvga chiqmaydi — qoralama (DRAFT) bo'lib qoladi
        let unsignedBrand = false;
        if (factory_id) {
            const f = await prisma.factories.findUnique({ where: { id: Number(factory_id) }, select: { contract_signed_at: true } });
            unsignedBrand = !!f && !f.contract_signed_at;
        }

        const product = await prisma.$transaction(async (tx) => {
            const validCategories = await tx.categories.findMany({
                where: { id: { in: categories } },
                select: { id: true }
            });

            const validSizes = await tx.sizes.findMany({
                where: { id: { in: sizes } },
                select: { id: true }
            });
            const validColors = await tx.colors.findMany({
                where: { id: { in: colors } },
                select: { id: true }
            });

            if (!validCategories.length || !validSizes.length || !validColors.length) {
                throw BaseError.BadRequest("Berilgan kategoriya, o'lcham yoki ranglar topilmadi");
            };
            const audience = await resolveAudience(validCategories.map((c) => c.id), { gender, age_groups });
            const price_tier = await computeTier(price, validCategories.map((c) => c.id));

            return tx.products.create({
                data: {
                    price,
                    product_images,
                    discount,
                    type,
                    weight,
                    volume_x,
                    volume_y,
                    volume_z,
                    actual_product_link: actual_product_link ?? "",
                    factory_id: factory_id || null,
                    ...(unsignedBrand ? { status: "DRAFT" as const } : {}),
                    gender: audience.gender,
                    age_groups: audience.age_groups,
                    price_tier,
                    categories: {
                        connect: validCategories.map((c: any) => ({ id: c.id }))
                    },
                    sizes: {
                        connect: validSizes.map((s: any) => ({ id: s.id }))
                    },
                    colors: {
                        connect: validColors.map((c: any) => ({ id: c.id }))
                    },
                    translations: {
                        create: translations
                    },
                } as Prisma.ProductsUncheckedCreateInput,
                include: {
                    categories: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    sizes: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    colors: {
                        include: {
                            translations: { where: { lang: languageCode } }
                        }
                    },
                    translations: true
                }
            });
        });

        // darhol sotuvga çiqqan bo'lsa — mos mijozlarga push (qoralama bo'lsa — jim)
        void pushNewProduct(product.id);

        // "Telegram kanalga yuborish" belgilangan bo'lsa — post. Xato bo'lsa ham mahsulot saqlanadi, sabab qaytariladi.
        let channel: { ok: boolean; error?: string } | undefined;
        if (req.body.post_to_channel) {
            try {
                await publishProduct(product.id);
                channel = { ok: true };
            } catch (e) {
                channel = { ok: false, error: e instanceof ChannelError ? e.message : "Kanalga yuborib bo'lmadi" };
            }
        }

        return res.status(201).json({
            ok: true,
            message: "Product created successfully",
            product: localizeProduct(product, languageCode),
            channel,
        });
    } catch (error: any) {
        next(error);
    }
};

export const updateProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { price, product_images, categories, sizes, colors, translations, discount, type, factory_id, weight, volume_x, volume_y, volume_z } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        const data: any = {};
        if (price !== undefined) data.price = price;
        if (product_images !== undefined) data.product_images = product_images;
        if (weight !== undefined) data.weight = weight;
        if (volume_x !== undefined) data.volume_x = volume_x;
        if (volume_y !== undefined) data.volume_y = volume_y;
        if (volume_z !== undefined) data.volume_z = volume_z;
        if (req.body.gender !== undefined) data.gender = req.body.gender;
        if (Array.isArray(req.body.age_groups)) data.age_groups = sortAges(req.body.age_groups);

        if (categories && Array.isArray(categories) && categories.length > 0) {
            const validCategories = await prisma.categories.findMany({
                where: { id: { in: categories } },
                select: { id: true }
            });
            data.categories = { set: validCategories.map((c: any) => ({ id: c.id })) };
            // «kim uchun» belgilanmagan eski mahsulot — yangi kategoriyadan to'ldiriladi
            if (req.body.gender === undefined || !Array.isArray(req.body.age_groups)) {
                const cur = await prisma.products.findUnique({ where: { id: Number(id) }, select: { gender: true, age_groups: true } });
                const guess = await resolveAudience(validCategories.map((c: any) => c.id), {});
                if (req.body.gender === undefined && !cur?.gender && guess.gender) data.gender = guess.gender;
                if (!Array.isArray(req.body.age_groups) && !cur?.age_groups?.length && guess.age_groups.length) data.age_groups = guess.age_groups;
            }
        }
        if (sizes && Array.isArray(sizes) && sizes.length > 0) {
            const validSizes = await prisma.sizes.findMany({
                where: { id: { in: sizes } },
                select: { id: true }
            });
            data.sizes = { set: validSizes.map((s: any) => ({ id: s.id })) };
        }
        if (colors && Array.isArray(colors) && colors.length > 0) {
            const validColors = await prisma.colors.findMany({
                where: { id: { in: colors } },
                select: { id: true }
            });
            data.colors = { set: validColors.map((c: any) => ({ id: c.id })) };
        }
        if (discount) {
            data.discount = discount;
        };
        if (type) {
            data.type = type;
        }
        if (factory_id !== undefined) {
            data.factory_id = factory_id;
        }
        if (translations) {
            data.translations = {
                deleteMany: {},
                create: translations
            };
        }

        const product = await prisma.products.update({
            where: { id: Number(id) },
            data,
            include: {
                categories: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                sizes: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                colors: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                },
                translations: true
            }
        });

        if (price !== undefined || data.categories) {
            await refreshTier(product.id);
            (product as any).price_tier = (await prisma.products.findUnique({ where: { id: product.id }, select: { price_tier: true } }))?.price_tier ?? null;
        }

        // Kanalda posti bor mahsulot tahrirlansa — post ham yangilanadi (narx, rasm, matn)
        let channel: { ok: boolean; error?: string } | undefined;
        if (product.channel_message_id) {
            try {
                channel = { ok: await updateProductPost(product.id) };
            } catch (e) {
                channel = { ok: false, error: e instanceof ChannelError ? e.message : "Kanal postini yangilab bo'lmadi" };
            }
        }

        return res.status(200).json({
            ok: true,
            message: "Product updated successfully",
            product: localizeProduct(product, languageCode),
            channel,
        });
    } catch (error) {
        next(error);
    }
};

export const deleteProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const productId = Number(id);

        // kanaldagi postni olib tashlash (bo'lmasa "Sotuvda yo'q") — xato mahsulot o'chirishni to'xtatmaydi
        await removeProductPost(productId).catch((e) => console.error("Kanal postini o'chirib bo'lmadi:", e?.message));

        await prisma.$transaction([
            prisma.orderItem.deleteMany({ where: { productId } }),
            prisma.productTranslations.deleteMany({ where: { productId } }),
            prisma.reviews.deleteMany({ where: { product_id: productId } }),
            prisma.products.delete({ where: { id: productId } }),
        ]);

        return res.status(200).json({ message: "Product deleted successfully" });
    } catch (error) {
        next(error);
    }
};

export const createCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { translations, parentId } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        console.log(languageCode, 'someting has changed in my life');


        const category = await prisma.categories.create({
            data: {
                parentId: parentId ? Number(parentId) : null,
                translations: {
                    create: translations
                }
            },
            include: {
                translations: { where: { lang: languageCode } }
            }
        });

        return res.status(201).json({
            ok: true,
            message: "Category created successfully",
            category: localizeCategory(category, languageCode)
        });
    } catch (error) {
        next(error);
    }
};

export const updateCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { translations, parentId } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        await prisma.categoryTranslations.deleteMany({ where: { categoryId: Number(id) } });

        const category = await prisma.categories.update({
            where: { id: Number(id) },
            data: {
                parentId: parentId ? Number(parentId) : null,
                translations: {
                    create: translations
                }
            },
            include: {
                translations: { where: { lang: languageCode } }
            }
        });

        // ota bo'lim o'zgarsa meros chegaralar ham o'zgaradi
        void recomputePriceTiers().catch(() => {});

        return res.status(200).json({
            ok: true,
            message: "Category updated successfully",
            category: localizeCategory(category, languageCode)
        });
    } catch (error) {
        next(error);
    }
};

export const deleteCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        await prisma.categoryTranslations.deleteMany({ where: { categoryId: Number(id) } });
        await prisma.categories.delete({ where: { id: Number(id) } });
        void recomputePriceTiers().catch(() => {});
        return res.status(200).json({ message: "Category deleted successfully" });
    } catch (error) {
        next(error);
    }
};

export const getCategoryById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const category = await prisma.categories.findUnique({
            where: { id: Number(id) },
            include: {
                translations: true
            }
        });
        if (!category) {
            return res.status(404).json({ message: "Category not found" });
        }
        return res.status(200).json(category);
    } catch (error) {
        next(error);
    }
};

export const getCategories = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { q } = req.query;
        const languageCode = (req as any).languageCode || 'uz';
        const where: any = {};
        if (q) {
            where.translations = {
                some: {
                    name: { contains: q as string, mode: 'insensitive' }
                }
            };
        }
        const categories = await prisma.categories.findMany({
            where,
            include: {
                translations: { where: { lang: languageCode } },
                children: {
                    include: {
                        translations: { where: { lang: languageCode } }
                    }
                }
            }
        });
        return res.status(200).json(categories.map(c => ({
            ...localizeCategory(c, languageCode),
            children: c.children?.map(child => localizeCategory(child, languageCode))
        })));
    } catch (error) {
        next(error);
    }
};

export const getSizes = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const languageCode = (req as any).languageCode || 'uz';
        const sizes = await prisma.sizes.findMany({
            include: {
                translations: { where: { lang: languageCode } }
            }
        });
        return res.status(200).json(sizes.map(s => localizeSize(s, languageCode)));
    } catch (error) {
        next(error);
    }
};

export const getColors = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const languageCode = (req as any).languageCode || 'uz';
        const colors = await prisma.colors.findMany({
            include: {
                translations: { where: { lang: languageCode } }
            }
        });
        return res.status(200).json(colors.map(c => localizeColor(c, languageCode)));
    } catch (error) {
        next(error);
    }
};

export const createSize = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { translations } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        const size = await prisma.sizes.create({
            data: {
                translations: {
                    create: translations
                }
            },
            include: {
                translations: { where: { lang: languageCode } }
            }
        });

        return res.status(201).json({
            ok: true,
            message: "Size created successfully",
            size: localizeSize(size, languageCode)
        });
    } catch (error) {
        next(error);
    }
};

export const deleteSize = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        await prisma.sizeTranslations.deleteMany({ where: { sizeId: Number(id) } });
        await prisma.sizes.delete({ where: { id: Number(id) } });
        return res.status(200).json({ message: "Size deleted successfully" });
    } catch (error) {
        next(error);
    }
};

export const createColor = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { translations } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

        const color = await prisma.colors.create({
            data: {
                translations: {
                    create: translations
                }
            },
            include: {
                translations: { where: { lang: languageCode } }
            }
        });

        return res.status(201).json({
            ok: true,
            message: "Color created successfully",
            color: localizeColor(color, languageCode)
        });
    } catch (error) {
        next(error);
    }
};

export const deleteColor = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        await prisma.colorTranslations.deleteMany({ where: { colorId: Number(id) } });
        await prisma.colors.delete({ where: { id: Number(id) } });
        return res.status(200).json({ message: "Color deleted successfully" });
    } catch (error) {
        next(error);
    }
};


export const recommendedAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const now = new Date();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(now.getDate() - 30);

        const newestProducts = await prisma.products.findMany({
            where: {
                status: "PUBLISHED",
                createdAt: {
                    gte: thirtyDaysAgo,
                    lte: now,
                }
            },
            include: {
                translations: true,
                categories: {
                    include: {
                        translations: true
                    }
                },
                reviews: true,
                factory: { select: BRAND_SELECT },
            }
        });

        const soldCountData = await prisma.orderItem.groupBy({
            by: ['productId'],
            _sum: {
                quantity: true
            },
            orderBy: {
                _sum: {
                    quantity: 'desc'
                }
            },
            take: 10
        });

        const soldCount: Record<number, number> = {};
        soldCountData.forEach(item => {
            soldCount[item.productId] = item._sum.quantity || 0;
        });

        const topSoldIds = soldCountData.map(item => item.productId);

        const mostSoldProducts = await prisma.products.findMany({
            where: {
                status: "PUBLISHED",
                id: { in: topSoldIds }
            },
            include: {
                translations: true,
                categories: {
                    include: {
                        translations: true
                    }
                },
                reviews: true,
                factory: { select: BRAND_SELECT },
            }
        });

        const languageCode = req.languageCode || "uz";

        return res.status(200).json({
            ok: true,
            newest: newestProducts.map(product => toPublicProduct({ ...localizeProduct(product, languageCode), brand: publicBrand(product.factory), factory: undefined })),
            mostSold: mostSoldProducts.map(product => toPublicProduct({ ...localizeProduct(product, languageCode), brand: publicBrand(product.factory), factory: undefined })),
            message: "Recommended products fetched successfully"
        });
    } catch (error) {
        next(error);
    };
};
/** Admin: mahsulotni Telegram kanalga yuborish (bor bo'lsa — postni yangilash) */
export const postProductToChannel = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const r = await publishProduct(Number(req.params.id));
        return res.status(200).json({
            ok: true,
            ...r,
            message: r.updated ? "Kanaldagi post yangilandi" : "Mahsulot kanalga yuborildi",
        });
    } catch (e) {
        if (e instanceof ChannelError) return res.status(e.code >= 400 && e.code < 600 ? e.code : 400).json({ ok: false, message: e.message });
        next(e);
    }
};

/** Admin: kanal sozlanganmi */
export const channelStatus = async (_req: Request, res: Response) => {
    return res.status(200).json({ ok: true, enabled: isChannelEnabled() });
};

/**
 * Admin: belgilangan mahsulotlarni bittada o'chirish.
 * Buyurtmasi bor mahsulot O'CHIRILMAYDI (mijoz buyurtmalari buzilmasin) — javobda sababi bilan qaytariladi.
 */
export const bulkDeleteProducts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const ids = [...new Set((req.body.ids as number[]).map(Number))].filter((n) => Number.isInteger(n) && n > 0);
        const rows = await prisma.products.findMany({
            where: { id: { in: ids } },
            select: { id: true, _count: { select: { orderItems: true } } },
        });
        const withOrders = rows.filter((r) => r._count.orderItems > 0).map((r) => r.id);
        const deletable = rows.filter((r) => r._count.orderItems === 0).map((r) => r.id);
        const notFound = ids.filter((id) => !rows.some((r) => r.id === id));

        // kanaldagi postlarni olib tashlash — xato o'chirishni to'xtatmaydi
        for (const id of deletable) {
            await removeProductPost(id).catch((e) => console.error("Kanal postini o'chirib bo'lmadi:", e?.message));
        }
        if (deletable.length) {
            await prisma.$transaction([
                prisma.productTranslations.deleteMany({ where: { productId: { in: deletable } } }),
                prisma.reviews.deleteMany({ where: { product_id: { in: deletable } } }),
                prisma.products.deleteMany({ where: { id: { in: deletable } } }),
            ]);
        }

        return res.status(200).json({
            ok: true,
            deleted: deletable,
            skipped: withOrders.map((id) => ({ id, reason: "buyurtmasi bor" })),
            notFound,
            message: `${deletable.length} ta mahsulot o'chirildi${withOrders.length ? `, ${withOrders.length} tasi buyurtmasi borligi uchun qoldirildi` : ""}`,
        });
    } catch (error) {
        next(error);
    }
};

/** Admin: brend mahsulotini sabab bilan rad etish (DRAFT qoladi, brend kabinetida sabab ko'rinadi) */
export const rejectProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.params.id);
        const p = await prisma.products.findUnique({ where: { id }, select: { id: true, status: true } });
        if (!p) return res.status(404).json({ ok: false, message: "Mahsulot topilmadi" });
        if (p.status === "PUBLISHED") {
            // sotuvdagi mahsulot rad etilsa — saytdan olinadi va kanal posti o'chiriladi
            await removeProductPost(id).catch(() => {});
        }
        await prisma.products.update({ where: { id }, data: { status: "DRAFT", reject_reason: String(req.body.reason).trim() } });
        return res.json({ ok: true, message: "Mahsulot rad etildi" });
    } catch (error) {
        next(error);
    }
};
