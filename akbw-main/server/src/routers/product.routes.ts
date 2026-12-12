import Joi from "joi";
import { Router } from "express";
// @ts-ignore
import { validate } from "../middleware/validate.middleware.js";
import {
  categoriesSchema,
  categoriesUpdateSchema,
  createProductSchema,
  updateProductSchema,
} from "../validators/product.validator.js";
import {
  bulkDeleteProducts,
  postProductToChannel,
  channelStatus,
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryById,
  getSizes,
  getColors,
  createSize,
  createColor,
  deleteSize,
  deleteColor,
  recommendedAll,
  rejectProduct,
} from "../controllers/product.controller.js";
import { langaugeMiddleware } from "../middleware/language.middleware.js";
import { getPriceTiers, updatePriceTiers } from "../controllers/priceTier.controller.js";
import { checkAdmins } from "../middleware/admin.middleware.js";
const router = Router();

// Categories section
router.get("/categories/:id", getCategoryById);
router.get("/categories", langaugeMiddleware, getCategories);
router.delete("/categories/:id", checkAdmins, deleteCategory);
router.post(
  "/categories",
  checkAdmins,
  validate(categoriesSchema),
  createCategory,
);
router.put(
  "/categories/:id",
  checkAdmins,
  langaugeMiddleware,
  validate(categoriesUpdateSchema),
  updateCategory,
);

// Narx toifalari (Arzon / Standart / Premium) chegaralari
const tierValue = Joi.number().integer().min(1000).max(1_000_000_000).allow(null).required();
router.get("/price-tiers", langaugeMiddleware, getPriceTiers);
router.put(
  "/price-tiers",
  checkAdmins,
  validate(
    Joi.object({
      categories: Joi.array()
        .items(Joi.object({ id: Joi.number().integer().positive().required(), tier_mid_from: tierValue, tier_premium_from: tierValue }))
        .min(1)
        .max(500)
        .unique("id")
        .required(),
    }),
  ),
  updatePriceTiers,
);

// Sizes section
router.get("/sizes", langaugeMiddleware, getSizes);
router.post("/sizes", checkAdmins, createSize);
router.delete("/sizes/:id", checkAdmins, deleteSize);

// Colors section
router.get("/colors", langaugeMiddleware, getColors);
router.post("/colors", checkAdmins, createColor);
router.delete("/colors/:id", checkAdmins, deleteColor);

// Products section
router.get("/", getProducts);
router.get("/recommended/all", recommendedAll);
router.post("/", checkAdmins, validate(createProductSchema), createProduct);
// Telegram kanal
router.get("/channel/status", checkAdmins, channelStatus);
// Belgilanganlarni bittada o'chirish
router.post("/bulk-delete", checkAdmins, validate(Joi.object({ ids: Joi.array().items(Joi.number().integer().positive()).min(1).max(200).required() })), bulkDeleteProducts);
router.post("/:id/channel", checkAdmins, postProductToChannel);
// Brend mahsulotini rad etish (sabab brend kabinetida ko'rinadi)
router.post("/:id/reject", checkAdmins, validate(Joi.object({ reason: Joi.string().trim().min(3).max(500).required() })), rejectProduct);
router.put("/:id", checkAdmins, validate(updateProductSchema), updateProduct);
router.get("/:id", getProductById);
router.delete("/:id", checkAdmins, deleteProduct);

export default router;
