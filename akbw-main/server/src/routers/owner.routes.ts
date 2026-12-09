import { Router } from "express";
import { checkAdmins } from "../middleware/admin.middleware.js";
import { loginLimiterByIp } from "../middleware/security.middleware.js";
import {
    ownerAuditList,
    ownerDeletePasskey,
    ownerFactoryToken,
    ownerLoginOptions,
    ownerLoginVerify,
    ownerPasskeys,
    ownerRegisterOptions,
    ownerRegisterVerify,
    ownerSetupAuth,
    ownerSheetsGet,
    ownerSheetsSet,
    ownerSheetsSync,
    ownerSetupVerify,
} from "../controllers/owner.controller.js";

/** Loyiha egasi: Touch ID (passkey) bilan admin / HST / akbw.uz ga kirish */
const router = Router();

// qurilmani ulash va boshqarish — admin panelda, ega o'z admin tokeni bilan
router.post("/passkey/register/options", checkAdmins, ownerRegisterOptions);
router.post("/passkey/register/verify", checkAdmins, ownerRegisterVerify);
router.get("/passkeys", checkAdmins, ownerPasskeys);
// parolsiz birinchi ulash — bir martalik havola tokeni bilan
router.post("/setup/options", loginLimiterByIp, ownerSetupAuth, ownerRegisterOptions);
router.post("/setup/verify", loginLimiterByIp, ownerSetupAuth, ownerSetupVerify);
router.delete("/passkeys/:id", checkAdmins, ownerDeletePasskey);
router.get("/audit", checkAdmins, ownerAuditList);
router.get("/sheets", checkAdmins, ownerSheetsGet);
router.put("/sheets", checkAdmins, ownerSheetsSet);
router.post("/sheets/sync", checkAdmins, ownerSheetsSync);

// kirish — ochiq, lekin urinishlar cheklangan
router.post("/login/options", loginLimiterByIp, ownerLoginOptions);
router.post("/login/verify", loginLimiterByIp, ownerLoginVerify);
router.post("/factory-token", ownerFactoryToken);

export default router;
