import type { NextFunction, Request, Response } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { prisma } from "../db/client.js";
import { signPhoneProof } from "../utils/phoneProof.util.js";
import { telegramContactPhone, telegramUserId } from "../utils/telegramAuth.util.js";

/**
 * Telegram Mini App (do'kon boti) orqali kirish — SMS kodsiz.
 * 1) /telegram — initData bo'yicha: shu Telegram akkaunti bog'langan mijoz bo'lsa, darhol tokenlar.
 * 2) /telegram/contact — mijoz «Raqamni yuborish» ni bossa: raqam bazada bor — bog'lab kiritamiz;
 *    yo'q — ro'yxatdan o'tish uchun raqam va uning tasdig'i (verifyToken) qaytadi.
 * 3) /telegram/link — saytga boshqa yo'l bilan kirgan mijozni Telegram akkauntiga bog'lash (xabarlar uchun).
 */

const issueTokens = async (userId: string) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) throw new Error("JWT_SECRET is not defined");
  const refreshToken = crypto.randomBytes(40).toString("hex");
  await prisma.user.update({ where: { id: userId }, data: { refreshToken } });
  return { token: jwt.sign({ id: userId }, jwtSecret, { expiresIn: "7d" }), refreshToken };
};

/** Telegram ID ni shu mijozga bog'lash (boshqa akkauntda bo'lsa — undan olib) */
const attach = async (userId: string, tgId: string) => {
  await prisma.$transaction([
    prisma.user.updateMany({ where: { telegramId: tgId, NOT: { id: userId } }, data: { telegramId: null } }),
    prisma.user.update({ where: { id: userId }, data: { telegramId: tgId } }),
  ]);
};

const deny = (res: Response) =>
  res.status(401).json({ ok: false, message: "Telegram ma'lumotlari tasdiqlanmadi" });

export const telegramLogin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tgId = telegramUserId(req.body?.initData);
    if (!tgId) return deny(res);
    const user = await prisma.user.findUnique({ where: { telegramId: tgId }, select: { id: true, phone: true } });
    if (!user || user.phone.startsWith("deleted:")) return res.status(200).json({ ok: false, needPhone: true });
    return res.status(200).json({ ok: true, ...(await issueTokens(user.id)) });
  } catch (e) {
    next(e);
  }
};

export const telegramContact = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tgId = telegramUserId(req.body?.initData);
    if (!tgId) return deny(res);
    const digits = telegramContactPhone(req.body?.contact, tgId);
    if (!digits) return deny(res);
    // bazada raqamlar turli ko'rinishda saqlangan bo'lishi mumkin («+998 90 …») — faqat raqamlar bo'yicha qidiramiz
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User" WHERE regexp_replace(phone, '\\D', '', 'g') = ${digits} LIMIT 1`;
    const id = rows[0]?.id;
    if (id) {
      await attach(id, tgId);
      return res.status(200).json({ ok: true, ...(await issueTokens(id)) });
    }
    // yangi mijoz: raqam Telegram tomonidan tasdiqlangan — SMS kerak emas, faqat ro'yxatdan o'tish formasi
    return res.status(200).json({ ok: false, register: true, phone: `+${digits}`, verifyToken: signPhoneProof(digits) });
  } catch (e) {
    next(e);
  }
};

export const telegramLink = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tgId = telegramUserId(req.body?.initData);
    if (!tgId) return deny(res);
    await attach(req.user, tgId);
    return res.status(200).json({ ok: true });
  } catch (e) {
    next(e);
  }
};
