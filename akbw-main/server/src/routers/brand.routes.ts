import { Router } from "express";
import { getBrand, listBrands } from "../controllers/brand.controller.js";

// Ochiq: saytdagi «Brendlar» bo'limi
const router = Router();
router.get("/", listBrands);
router.get("/:slug", getBrand);

export default router;
