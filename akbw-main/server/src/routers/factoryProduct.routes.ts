import Joi from "joi";
import { Router } from "express";
import { factoryAuth } from "../middleware/auth.middleware.js";
import { langaugeMiddleware } from "../middleware/language.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { AGE_GROUPS, GENDERS } from "../utils/audience.util.js";
import {
    createFactoryProduct,
    deleteFactoryProduct,
    getFactoryProduct,
    listFactoryProducts,
    updateFactoryProduct,
    updateFactoryProductStock,
} from "../controllers/factoryProduct.controller.js";

const ids = Joi.array().items(Joi.number().integer().positive()).min(1).max(60);
const translation = Joi.object({
    lang: Joi.string().valid("uz", "ru", "en").required(),
    name: Joi.string().trim().max(200).allow(""),
    description: Joi.string().trim().max(5000).allow(""),
});
// uz nomi va tavsifi majburiy; ru/en ixtiyoriy
const translations = Joi.array()
    .items(translation)
    .min(1)
    .max(3)
    .unique("lang")
    .custom((v: any[], h) => {
        const uz = v.find((t) => t.lang === "uz");
        if (!uz?.name?.trim() || !uz?.description?.trim()) return h.message({ custom: "Özbekça nom va tavsif majburiy" });
        return v;
    });
// qoldiq: har bir o'lcham × rang uchun hozir nechta bor
const stockRow = Joi.object({
    sizeId: Joi.number().integer().positive().allow(null).required(),
    colorId: Joi.number().integer().positive().allow(null).required(),
    quantity: Joi.number().integer().min(0).max(100000).required(),
});
const stock = Joi.array().items(stockRow).min(1).max(600);

const fields = {
    price: Joi.number().integer().min(1000).max(100_000_000),
    discount: Joi.number().integer().min(0).max(90),
    product_images: Joi.array().items(Joi.string().uri({ scheme: ["http", "https"] }).max(500)).min(1).max(10),
    categories: ids,
    sizes: ids,
    colors: ids,
    translations,
    weight: Joi.number().min(0.01).max(50),
    volume_x: Joi.number().min(0).max(300),
    volume_y: Joi.number().min(0).max(300),
    volume_z: Joi.number().min(0).max(300),
    // kim uchun: jins va yosh guruhlari (utils/audience.util.ts)
    gender: Joi.string().valid(...GENDERS),
    age_groups: Joi.array().items(Joi.string().valid(...AGE_GROUPS)).min(1).max(5).unique(),
};

const createSchema = Joi.object({
    ...fields,
    price: fields.price.required(),
    product_images: fields.product_images.required(),
    categories: fields.categories.required(),
    sizes: fields.sizes.required(),
    colors: fields.colors.required(),
    translations: fields.translations.required(),
    weight: fields.weight.required(),
    gender: fields.gender.required(),
    age_groups: fields.age_groups.required(),
    stock: stock.required(),
});
const updateSchema = Joi.object(fields).min(1);

const router = Router();
router.use(factoryAuth, langaugeMiddleware);
router.get("/", listFactoryProducts);
router.post("/", validate(createSchema), createFactoryProduct);
router.get("/:id", getFactoryProduct);
router.patch("/:id", validate(updateSchema), updateFactoryProduct);
router.put("/:id/stock", validate(Joi.object({ stock: stock.required() })), updateFactoryProductStock);
router.delete("/:id", deleteFactoryProduct);

export default router;
