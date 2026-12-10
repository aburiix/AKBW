import { checkAdmins } from "../middleware/admin.middleware.js";
import { Router } from "express";
import { createFactory, getAllFactories, updateFactory, deleteFactory, setFactoryStatus, resendFactoryCredentials, setFactoryContract, exportFactoriesExcel, getFactoryProfile } from "../controllers/factory.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { adminCreatePayout, adminDeletePayout, adminFactoryPayouts, adminPayoutSummary } from "../controllers/factoryPayout.controller.js";
import { factoryCreateValidator, factoryUpdateValidator, factoryStatusValidator, factoryContractValidator } from "../validators/factory.validator.js";

const router = Router();

router.post("/", checkAdmins, validate(factoryCreateValidator), createFactory);
router.get("/", checkAdmins, getAllFactories);
// Barcha hamkorlar va arizalar — Excel (pasport ochiq, faqat admin)
router.get("/export.xlsx", checkAdmins, exportFactoriesExcel);
// Brendlarga to'lov: AKBW qarzi (yetkazilgan sotuv − to'langan) va to'lovlar tarixi
router.get("/payouts/summary", checkAdmins, adminPayoutSummary);
router.delete("/payouts/:payoutId", checkAdmins, adminDeletePayout);
router.get("/:id/payouts", checkAdmins, adminFactoryPayouts);
router.get("/:id/profile", checkAdmins, getFactoryProfile);
router.post("/:id/payouts", checkAdmins, adminCreatePayout);
// Ariza: tasdiqlash / rad etish / bloklash
router.patch("/:id/status", checkAdmins, validate(factoryStatusValidator), setFactoryStatus);
// Login-parolni qayta yaratib SMS bilan yuborish
router.post("/:id/credentials", checkAdmins, resendFactoryCredentials);
// Verifikatsiya: komissiya shartnomasi imzolandi / bekor
router.patch("/:id/contract", checkAdmins, validate(factoryContractValidator), setFactoryContract);
router.patch("/:id", checkAdmins, validate(factoryUpdateValidator), updateFactory);
router.delete("/:id", checkAdmins, deleteFactory);

export default router;