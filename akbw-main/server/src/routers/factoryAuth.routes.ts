import { loginLimiterByAccount, loginLimiterByIp, logFailedLogin, factoryRegisterLimiter } from "../middleware/security.middleware.js";
import {
    Router
} from "express";
import {
    registerFactory,
    loginFactory,
    getMeFactory,
    updateMyFactory,
    changeMyPassword,
    changeMyLogin,
    requestContract,
} from "../controllers/factoryAuth.controller.js";
import { auth, factoryAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { factorySelfRegisterValidator, factoryProfileValidator, factoryPasswordValidator, factoryLoginChangeValidator } from "../validators/factory.validator.js";

const router = Router();

// Ochiq: brend ariza qoldiradi (PENDING), admin tasdiqlaydi. Admin brendni /api/factory orqali darhol faol qo'shadi.
router.post("/register", factoryRegisterLimiter, validate(factorySelfRegisterValidator), registerFactory);
router.get("/me", factoryAuth, getMeFactory);
router.patch("/me", factoryAuth, validate(factoryProfileValidator), updateMyFactory);
// parolni taxmin qilishga qarshi: login kabi IP cheklovi (faqat muvaffaqiyatsizlar sanaladi)
router.post("/password", factoryAuth, loginLimiterByIp, validate(factoryPasswordValidator), changeMyPassword);
router.post("/login-change", factoryAuth, loginLimiterByIp, validate(factoryLoginChangeValidator), changeMyLogin);
// Verifikatsiya: shartnomani Didox orqali yuborishni so'rash
router.post("/contract-request", factoryAuth, requestContract);
router.post("/login", logFailedLogin("factory"), loginLimiterByIp, loginLimiterByAccount, loginFactory);

export default router;
