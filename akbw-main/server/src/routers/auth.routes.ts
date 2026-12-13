import {
    Router,
} from "express";
import {
    register,
    login,
    refreshUserToken,
} from "../controllers/auth.controller.js";
import {
    validate
} from "../middleware/validate.middleware.js";
import { telegramContact, telegramLink, telegramLogin } from "../controllers/telegramAuth.controller.js";
import { userAuth } from "../middleware/auth.middleware.js";
import { loginLimiterByIp } from "../middleware/security.middleware.js";
import {
    loginSchema,
    registerSchema
} from "../validators/auth.validator.js";
const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/refresh", refreshUserToken);
// Telegram Mini App (do'kon boti) — SMS kodsiz kirish
router.post("/telegram", loginLimiterByIp, telegramLogin);
router.post("/telegram/contact", loginLimiterByIp, telegramContact);
router.post("/telegram/link", userAuth, telegramLink);

export default router;
