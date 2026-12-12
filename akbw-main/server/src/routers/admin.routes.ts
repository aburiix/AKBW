import { loginLimiterByAccount, loginLimiterByIp, logFailedLogin } from "../middleware/security.middleware.js";
import { Router } from "express";
import { validate } from "../middleware/validate.middleware.js";
import { createRoleSchema, adminLoginSchema, updateStaffSchema } from "../validators/admin.validator.js";
import {
    adminLogin,
    createAdmin,
    getAdmins,
    getAdminById,
    updateAdmin,
    deleteAdmin,
    getAdminMe,
    getStaffMeta,
    refreshAdminToken
} from "../controllers/admin.controller.js";
import { checkAdmins } from "../middleware/admin.middleware.js";

const router = Router();

router.post("/login", logFailedLogin("admin"), loginLimiterByIp, loginLimiterByAccount, validate(adminLoginSchema), adminLogin);
router.post("/refresh", refreshAdminToken);
router.get("/me", checkAdmins, getAdminMe);
// Xodimlar: faqat Direktor va ega (tekshiruv checkAdmins → utils/staffAccess.ts)
router.get("/staff/meta", checkAdmins, getStaffMeta);
router.get("/", checkAdmins, getAdmins);
router.get("/:id", checkAdmins, getAdminById);
router.post("/", checkAdmins, validate(createRoleSchema), createAdmin);
router.put("/:id", checkAdmins, validate(updateStaffSchema), updateAdmin);
router.delete("/:id", checkAdmins, deleteAdmin);

export default router;
