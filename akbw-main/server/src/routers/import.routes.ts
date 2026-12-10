import { Router } from "express";
import Joi from "joi";
import { checkAdmins } from "../middleware/admin.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { getSettings, importLink, importOne, previewPrice, publish, putSettings } from "../controllers/import.controller.js";

const router = Router();

const settingsSchema = Joi.object({
    cny_rate: Joi.number().positive().max(100000),
    usd_rate: Joi.number().positive().max(1000000),
    cargo_per_kg: Joi.number().integer().min(0).max(10000000),
    default_weight: Joi.number().positive().max(100),
    markup_percent: Joi.number().min(0).max(1000),
    round_to: Joi.number().integer().min(1).max(1000000),
    max_images: Joi.number().integer().min(1).max(15),
    ai_enabled: Joi.boolean(),
    style_notes: Joi.string().allow("").max(2000),
});

const importSchema = Joi.object({
    url: Joi.string().uri({ scheme: ["http", "https"] }).max(2000).required(),
    title: Joi.string().trim().min(1).max(1000).required(),
    description: Joi.string().allow("").max(20000),
    price: Joi.alternatives(Joi.string().max(200), Joi.number().positive()).required(),
    images: Joi.array().items(Joi.string().max(2000)).min(1).max(30).required(),
    sku_text: Joi.string().allow("").max(5000),
    weight_kg: Joi.number().positive().max(100).allow(null),
    categories: Joi.array().items(Joi.number().integer()),
    sizes: Joi.array().items(Joi.number().integer()),
    colors: Joi.array().items(Joi.number().integer()),
});

router.get("/settings", checkAdmins, getSettings);
router.put("/settings", checkAdmins, validate(settingsSchema), putSettings);
router.post("/price", checkAdmins, validate(Joi.object({ price: Joi.alternatives(Joi.string(), Joi.number()).required(), weight_kg: Joi.number().allow(null) })), previewPrice);
router.post("/product", checkAdmins, validate(importSchema), importOne);
router.post(
    "/link",
    checkAdmins,
    validate(Joi.object({ url: Joi.string().uri({ scheme: ["http", "https"] }).max(2000).required(), categories: Joi.array().items(Joi.number().integer()) })),
    importLink,
);
router.post("/publish/:id", checkAdmins, validate(Joi.object({ post_to_channel: Joi.boolean() })), publish);

export default router;
