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


const localizeProduct = (p: any, lang: string) => ({
    ...p,
    name: p.translations?.find((t: any) => t.lang === lang)?.name || "",
    description: p.translations?.find((t: any) => t.lang === lang)?.description || "",
    translations: undefined,
    categories: p.categories?.map((c: any) => localizeCategory(c, lang)),
    sizes: p.sizes?.map((s: any) => localizeSize(s, lang)),
    colors: p.colors?.map((c: any) => localizeColor(c, lang)),
    rating: p.reviews?.reduce((acc: any, review: any) => acc + review.rating, 0) / p.reviews?.length,
});

export const getProducts = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { q, category_id, color_id, size_id, min_price, max_price, sortBy, sortOrder, page = 1, limit = 10 } = req.query;
        const languageCode = (req as any).languageCode || 'uz';

        const where: any = { AND: [] };

        // Qoralamalar faqat adminga (admin panel ?status=DRAFT yoki ?status=ALL bilan so'raydi)
        const wantStatus = String((req.query as any).status ?? "").toUpperCase();
        if (wantStatus && wantStatus !== "PUBLISHED" && (await isAdminRequest(req))) {
            if (wantStatus === "DRAFT") where.AND.push({ status: "DRAFT" });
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

        if (min_price || max_price) {
            const priceFilter: any = {};
            if (min_price) priceFilter.gte = Number(min_price);
            if (max_price) priceFilter.lte = Number(max_price);
            where.AND.push({ price: priceFilter });
        }

        const skip = (Number(page) - 1) * Number(limit);
        const take = Number(limit);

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
                    translations: { where: { lang: languageCode } },
                    reviews: true,
                },
                orderBy,
                skip,
                take,
            }),
            prisma.products.count({ where })
        ]);

        return res.status(200).json({
            data: products.map(p => localizeProduct(p, languageCode)),
            meta: {
                total,
                page: Number(page),
                limit: Number(limit),
                totalPages: Math.ceil(total / Number(limit))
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
                translations: { where: { lang: languageCode } },
                reviews: true
            }
        });

        // qoralama mahsulot sahifasi faqat adminga ochiladi
        if (!product || (product.status === "DRAFT" && !(await isAdminRequest(req)))) {
            return res.status(404).json({ message: "Product not found" });
        }
        return res.status(200).json(localizeProduct(product, languageCode));
    } catch (error) {
        next(error);
    }
};

export const createProduct = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { price, product_images, categories, sizes, colors, translations, discount, type, factory_id, weight, volume_x, volume_y, volume_z, actual_product_link } = req.body;
        const languageCode = (req as any).languageCode || 'uz';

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
                    translations: { where: { lang: languageCode } }
                }
            });
        });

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

        if (categories && Array.isArray(categories) && categories.length > 0) {
            const validCategories = await prisma.categories.findMany({
                where: { id: { in: categories } },
                select: { id: true }
            });
            data.categories = { set: validCategories.map((c: any) => ({ id: c.id })) };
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
                translations: { where: { lang: languageCode } }
            }
        });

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
                reviews: true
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
                reviews: true
            }
        });

        const languageCode = req.languageCode || "uz";

        return res.status(200).json({
            ok: true,
            newest: newestProducts.map(product => localizeProduct(product, languageCode)),
            mostSold: mostSoldProducts.map(product => localizeProduct(product, languageCode)),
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
