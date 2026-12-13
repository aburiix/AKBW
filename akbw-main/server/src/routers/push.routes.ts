import { Router, type Request } from "express";
import Joi from "joi";
import jwt from "jsonwebtoken";
import { prisma } from "../db/client.js";
import { validate } from "../middleware/validate.middleware.js";
import { publicApiLimiter } from "../middleware/security.middleware.js";

/**
 * Ilova push-tokenini ro'yxatga olish. Kirmagan mijoz ham (umumiy e'lonlar uchun);
 * mijoz tokeni (Bearer) bo'lsa — telefon unga bog'lanadi (buyurtma va shaxsiy xabarlar).
 */
const router = Router();

const userIdOf = (req: Request): string | null => {
  const h = req.headers.authorization;
  const secret = process.env.JWT_SECRET;
  if (!h?.startsWith("Bearer ") || !secret) return null;
  try {
    const d: any = jwt.verify(h.slice(7), secret);
    return !d?.role && typeof d?.id === "string" ? d.id : null;
  } catch {
    return null;
  }
};

const tokenRule = Joi.string()
  .trim()
  .max(200)
  .pattern(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/)
  .required();

router.post(
  "/register",
  publicApiLimiter,
  validate(Joi.object({ token: tokenRule, platform: Joi.string().valid("ios", "android").required(), lang: Joi.string().valid("uz", "ru", "en").default("uz") })),
  async (req, res, next) => {
    try {
      const userId = userIdOf(req);
      const { token, platform, lang } = req.body;
      if (userId) {
        const u = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true } });
        if (!u || u.phone.startsWith("deleted:")) return res.status(401).json({ ok: false });
      }
      await prisma.pushToken.upsert({
        where: { token },
        create: { token, platform, lang, userId },
        update: { platform, lang, userId },
      });
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

/** Chiqqanda / bildirishnomani o'chirganda */
router.post("/unregister", publicApiLimiter, validate(Joi.object({ token: tokenRule })), async (req, res, next) => {
  try {
    await prisma.pushToken.deleteMany({ where: { token: req.body.token } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

export default router;
