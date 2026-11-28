import type { Request } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { prisma } from "../db/client.js";

/**
 * So'rov admin tomonidanmi? (token ixtiyoriy — bo'lmasa yoki noto'g'ri bo'lsa false, xato chiqmaydi).
 * Ochiq manzillarda qoralama mahsulotlarni faqat adminga ko'rsatish uchun.
 */
export async function isAdminRequest(req: Request): Promise<boolean> {
    try {
        const [scheme, token] = (req.headers.authorization ?? "").split(" ");
        if (scheme !== "Bearer" || !token || !process.env.JWT_SECRET) return false;
        const decoded = jwt.verify(token, process.env.JWT_SECRET) as JwtPayload & { id?: string | number; role?: string };
        if (decoded.role) return false; // fabrika tokeni admin emas
        const id = parseInt(String(decoded.id));
        if (Number.isNaN(id)) return false;
        return !!(await prisma.admins.findUnique({ where: { id }, select: { id: true } }));
    } catch {
        return false;
    }
}
