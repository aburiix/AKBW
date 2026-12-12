import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { auth, userAuth } from "../middleware/auth.middleware.js";
import { checkAdmins } from "../middleware/admin.middleware.js";
import {
  adminChatCounts,
  adminGetSettings,
  adminGetThread,
  adminListThreads,
  adminSendMessage,
  adminSetSettings,
  adminUpdateThread,
  chat,
  deleteMemory,
  deleteThread,
  getCurrent,
  getMe,
  getThread,
  requestOperator,
} from "../controllers/assistant.controller.js";

const router = Router();
const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch(next);

// Admin panel → Chatlar: barça suhbatlar (AI + operator), operator javobi, AI ni yoqiş/öçiriş, yopiş
router.get("/admin/threads", checkAdmins, wrap(adminListThreads));
router.get("/admin/chat-counts", checkAdmins, wrap(adminChatCounts));
router.get("/admin/threads/:id", checkAdmins, wrap(adminGetThread));
router.post("/admin/threads/:id/messages", checkAdmins, wrap(adminSendMessage));
router.patch("/admin/threads/:id", checkAdmins, wrap(adminUpdateThread));
// Admin panel: kunlik xabar limiti (bir mijozga) va sarf statistikasi
router.get("/admin/settings", checkAdmins, wrap(adminGetSettings));
router.put("/admin/settings", checkAdmins, wrap(adminSetSettings));

router.get("/me", userAuth, wrap(getMe));
// Umumiy chat (sayt va ilova): joriy suhbat, yangi xabarlar (?after=), operatorni çaqiriş
router.get("/current", userAuth, wrap(getCurrent));
router.post("/operator", userAuth, wrap(requestOperator));
router.get("/threads/:id", userAuth, wrap(getThread));
router.delete("/threads/:id", userAuth, wrap(deleteThread));
router.delete("/memory/:id", userAuth, wrap(deleteMemory));
router.delete("/memory", userAuth, wrap(deleteMemory));
router.post("/chat", userAuth, wrap(chat));

export default router;
