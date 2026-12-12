import type { NextFunction, Request, Response } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { checkAdmins } from "./admin.middleware.js";
import { isFactoryActive } from "../utils/factoryStatus.util.js";

/**
 * Xavfsizlik qatlamlari:
 * - kirish urinishlarini cheklash (parolni taxmin qilishga qarshi)
 * - ishchi bot uchun maxfiy kalit
 * - admin yoki fabrika tokeni talab qiladigan yo'llar
 */

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const tooMany = (minutes: number) => (_req: Request, res: Response) =>
  res.status(429).json({
    ok: false,
    code: "TOO_MANY_ATTEMPTS",
    message: `Juda ko'p noto'g'ri urinish. ${minutes} daqiqadan keyin qayta urinib ko'ring.`,
  });

// Nginx orqali kelgan haqiqiy IP (app "trust proxy" yoqilgan)
const common = { standardHeaders: true, legacyHeaders: false, validate: { trustProxy: false, xForwardedForHeader: false } } as const;

/** Admin/fabrika login: bitta IP — 15 daqiqada 10 ta, bitta raqam — 15 daqiqada 5 ta muvaffaqiyatsiz urinish */
export const loginLimiterByIp = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  handler: tooMany(15),
});
export const loginLimiterByAccount = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  // telefon raqami yoki login (aziz.karimov) — har biri öz hisobi
  keyGenerator: (req) => `acc:${digits(req.body?.phone) || String(req.body?.phone || req.body?.login || "x").trim().toLowerCase()}`,
  handler: tooMany(15),
});

/** SMS kodni tekshirish: bitta raqamga 10 daqiqada 6 ta urinish (5 xonali kodni taxmin qilishga qarshi) */
export const smsVerifyLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 6,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `sms:${digits(req.body?.phone)}`,
  handler: tooMany(10),
});

/** SMS yuborish: bitta IP — 15 daqiqada 8 ta (SMS balansini behuda sarflashga qarshi) */
export const smsSendLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 8,
  handler: tooMany(15),
});

/** Muvaffaqiyatsiz kirishni parolsiz qayd qilish */
export const logFailedLogin = (kind: string) => (req: Request, res: Response, next: NextFunction) => {
  res.on("finish", () => {
    if (res.statusCode === 401 || res.statusCode === 429) {
      const tail = digits(req.body?.phone).slice(-4) || "????";
      console.warn(`[login] ${kind} rad etildi status=${res.statusCode} ip=${req.ip} tel=***${tail}`);
    }
  });
  next();
};

/** Ishchi bot: X-Bot-Secret sarlavhasi server.env dagi BOT_API_SECRET ga teng bo'lishi shart */
export const checkBotSecret = (req: Request, res: Response, next: NextFunction) => {
  const expected = process.env.BOT_API_SECRET || "";
  const got = String(req.headers["x-bot-secret"] ?? "");
  const ok =
    expected.length >= 32 &&
    got.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!ok) return res.status(401).json({ ok: false, message: "Unauthorized" });
  next();
};

/** Admin yoki fabrika tokeni (masalan, jo'natma holatini o'zgartirish) */
export const checkAdminOrFactory = async (req: Request, res: Response, next: NextFunction) => {
  let factoryId: number | null = null;
  try {
    const token = req.headers.authorization?.split(" ")[1];
    const secret = process.env.JWT_SECRET;
    if (token && secret) {
      const decoded: any = jwt.verify(token, secret);
      if (decoded?.role === "factory" && decoded.id) factoryId = Number(decoded.id);
    }
  } catch {
    return res.status(401).json({ ok: false, message: "Unauthorized" });
  }
  if (factoryId) {
    try {
      // tasdiqlanmagan / bloklangan brend jo'natma holatini o'zgartira olmaydi
      if (!(await isFactoryActive(factoryId))) {
        return res.status(403).json({ ok: false, message: "Hisobingiz faol emas", code: "FACTORY_INACTIVE" });
      }
    } catch (error) {
      return next(error);
    }
    req.user = String(factoryId);
    (req as any).factoryId = factoryId;
    return next();
  }
  return checkAdmins(req, res, next);
};

/** Brendning o'zi ro'yxatdan o'tishi: bitta IP — soatiga 5 ta ariza (spamga qarshi) */
export const factoryRegisterLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  handler: tooMany(60),
});

/** Ochiq forma (Bog'lanish): bitta IP — soatiga 5 ta (Telegram'ga spamga qarshi) */
export const contactLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  handler: tooMany(60),
});

/** Tashqi xizmatga murojaat qiladigan ochiq yo'llar (yetkazib berish narxi, masofa): IP — daqiqasiga 30 ta */
export const publicApiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 30,
  handler: tooMany(1),
});

/** Ishchi bot so'rovlari: kalit oshkor bo'lsa ham zarar cheklansin — daqiqasiga 120 ta */
export const botLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 120,
  handler: tooMany(1),
});
