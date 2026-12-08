import Joi from "joi";
import { Router } from "express";
import { factoryAuth } from "../middleware/auth.middleware.js";
import { langaugeMiddleware } from "../middleware/language.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
    createFactoryProduct,
    deleteFactoryProduct,
    getFactoryProduct,
    listFactoryProducts,
    updateFactoryProduct,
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
});
const updateSchema = Joi.object(fields).min(1);

const router = Router();
router.use(factoryAuth, langaugeMiddleware);
router.get("/", listFactoryProducts);
router.post("/", validate(createSchema), createFactoryProduct);
router.get("/:id", getFactoryProduct);
router.patch("/:id", validate(updateSchema), updateFactoryProduct);
router.delete("/:id", deleteFactoryProduct);

export default router;
