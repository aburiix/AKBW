import { Router } from "express";
import { factoryAuth } from "../middleware/auth.middleware.js";
import {
    disconnectTelegram,
    getMessenger,
    listNotifications,
    readNotifications,
    resetMessengerLink,
} from "../controllers/factoryMessenger.controller.js";
import { myPayouts } from "../controllers/factoryPayout.controller.js";

const router = Router();
router.use(factoryAuth);
// «Xabarchi» (HST bot)
router.get("/messenger", getMessenger);
router.post("/messenger/reset", resetMessengerLink);
router.delete("/messenger/:id", disconnectTelegram);
// Kabinet xabarlari
router.get("/notifications", listNotifications);
router.post("/notifications/read", readNotifications);
// Balans (AKBW qarzi) va to'langanlar
router.get("/payouts", myPayouts);

export default router;
