import { checkAdmins } from "../middleware/admin.middleware.js";
import {
    Router
} from "express";
import {
    getUsers,
    getMe,
    updateProfile,
    deleteMe
} from "../controllers/user.controller.js";
import { auth, userAuth } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { updateProfileSchema } from "../validators/auth.validator.js";
import { createFamilyMember, deleteFamilyMember, listFamily, updateFamilyMember } from "../controllers/family.controller.js";
import { createFamilyMemberSchema, updateFamilyMemberSchema } from "../validators/family.validator.js";

const router = Router();

router.get("/me", userAuth, getMe);
router.put("/me", userAuth, validate(updateProfileSchema), updateProfile);
router.delete("/me", userAuth, deleteMe);
// «Oilam»: mijoz va oila a'zolarining o'lchamlari
router.get("/me/family", userAuth, listFamily);
router.post("/me/family", userAuth, validate(createFamilyMemberSchema), createFamilyMember);
router.put("/me/family/:id", userAuth, validate(updateFamilyMemberSchema), updateFamilyMember);
router.delete("/me/family/:id", userAuth, deleteFamilyMember);
router.get("/", checkAdmins, getUsers);

export default router;