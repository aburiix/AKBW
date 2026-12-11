import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";

/** Bitta profilga oila a'zolari soni (o'zidan tashqari) */
export const FAMILY_LIMIT = 10;

const EDITABLE = [
    "name",
    "relation",
    "gender",
    "birth_year",
    "birth_month",
    "height_cm",
    "chest_cm",
    "waist_cm",
    "hips_cm",
    "clothing_size",
    "shoe_size",
] as const;

/** Faqat ruxsat etilgan maydonlar; bo'sh satr — null. measured_by (VIP menejer) mijoz tomonidan o'zgarmaydi. */
function pickMember(body: Record<string, unknown>) {
    const data: Record<string, unknown> = {};
    for (const k of EDITABLE) {
        if (body[k] === undefined) continue;
        const v = body[k];
        if (typeof v === "string") {
            const t = v.trim();
            data[k] = t === "" ? null : k === "clothing_size" ? t.toUpperCase() : k === "shoe_size" ? t.replace(",", ".") : t;
        } else data[k] = v;
    }
    return data;
}

const ORDER = [{ is_self: "desc" as const }, { createdAt: "asc" as const }];

/** GET /api/user/me/family */
export const listFamily = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user as string;
        const data = await prisma.familyMember.findMany({ where: { userId }, orderBy: ORDER });
        return res.json({ ok: true, data });
    } catch (e) {
        next(e);
    }
};

/** POST /api/user/me/family — yangi a'zo; is_self bo'lsa mavjudini yangilaydi (o'zi bitta) */
export const createFamilyMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user as string;
        const data = pickMember(req.body);
        if (req.body.is_self === true) {
            const self = await prisma.familyMember.findFirst({ where: { userId, is_self: true } });
            const saved = self
                ? await prisma.familyMember.update({ where: { id: self.id }, data })
                : await prisma.familyMember.create({ data: { ...(data as any), userId, is_self: true } });
            return res.status(self ? 200 : 201).json({ ok: true, data: saved });
        }
        const count = await prisma.familyMember.count({ where: { userId, is_self: false } });
        if (count >= FAMILY_LIMIT) {
            return res.status(400).json({ ok: false, message: `Oila a'zolari ${FAMILY_LIMIT} tadan oshmaydi` });
        }
        const saved = await prisma.familyMember.create({ data: { ...(data as any), userId } });
        return res.status(201).json({ ok: true, data: saved });
    } catch (e) {
        next(e);
    }
};

/** PUT /api/user/me/family/:id */
export const updateFamilyMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user as string;
        const id = Number(req.params.id);
        const found = Number.isInteger(id) ? await prisma.familyMember.findFirst({ where: { id, userId } }) : null;
        if (!found) return res.status(404).json({ ok: false, message: "Topilmadi" });
        const saved = await prisma.familyMember.update({ where: { id }, data: pickMember(req.body) });
        return res.json({ ok: true, data: saved });
    } catch (e) {
        next(e);
    }
};

/** DELETE /api/user/me/family/:id */
export const deleteFamilyMember = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).user as string;
        const id = Number(req.params.id);
        const r = Number.isInteger(id) ? await prisma.familyMember.deleteMany({ where: { id, userId } }) : { count: 0 };
        if (!r.count) return res.status(404).json({ ok: false, message: "Topilmadi" });
        return res.json({ ok: true });
    } catch (e) {
        next(e);
    }
};
