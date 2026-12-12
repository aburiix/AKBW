import jwt from "jsonwebtoken";
import { prisma } from "../db/client.js";
import type { NextFunction, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import {
    LEVEL_PRESETS,
    SECTIONS,
    cleanPermissions,
    clipToCaps,
    effectivePermissions,
    grantCaps,
    isDirector,
    loginBase,
} from "../utils/staffAccess.js";

export const adminLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { password } = req.body;
        // "phone" maydoni: telefon raqami yoki login (aziz.karimov)
        const id = String(req.body.phone ?? "").trim();

        const admin =
            (await prisma.admins.findUnique({ where: { phone: id }, include: { access: true }, omit: { password: false } })) ??
            (await prisma.admins.findFirst({
                where: { login: { equals: id, mode: "insensitive" } },
                include: { access: true },
                omit: { password: false },
            }));

        if (!admin) {
            return res.status(401).json({ ok: false, message: "Login yoki parol noto'g'ri" });
        }

        const isPasswordValid = await bcrypt.compare(password, admin.password);
        if (!isPasswordValid) {
            return res.status(401).json({ ok: false, message: "Login yoki parol noto'g'ri" });
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined");
        }

        const token = jwt.sign({ id: admin.id }, jwtSecret, { expiresIn: "30d" });
        const refreshToken = crypto.randomBytes(40).toString("hex");

        await prisma.admins.update({
            where: { id: admin.id },
            data: { refreshToken },
        });

        return res.status(200).json({
            ok: true,
            token,
            refreshToken,
            admin: {
                id: admin.id,
                name: admin.name,
                lastName: admin.lastName,
                phone: admin.phone,
                login: admin.login,
                level: admin.level,
                permissions: admin.permissions,
                is_owner: admin.is_owner,
            },
        });
    } catch (error) {
        next(error);
    }
};

// ---------------- Xodimlar ----------------
// Direktor/ega — hamma xodim. Menejer ("staff.edit") — faqat öz qöşgan Ishçilari, huquqlari Menejernikidan oşmaydi.
const STAFF_SELECT = {
    id: true,
    name: true,
    lastName: true,
    phone: true,
    login: true,
    level: true,
    permissions: true,
    is_owner: true,
    createdById: true,
    createdBy: { select: { id: true, name: true, lastName: true } },
    createdAt: true,
} as const;

type Actor = {
    id: number;
    is_owner: boolean;
    level: string;
    permissions: string[];
    createdBy?: { is_owner: boolean; level: string; permissions: string[] } | null;
};
type Target = { id: number; is_owner: boolean; level: string; createdById: number | null };
const actorOf = (req: Request) => (req as any).admin as Actor;
const TARGET_SELECT = { id: true, is_owner: true, level: true, createdById: true } as const;

/** Bu xodimni boshqara oladimi (null — ha) */
function canManage(actor: Actor, target: Target) {
    if (target.is_owner) return "Loyiha egasini özgartirib bölmaydi";
    if (isDirector(actor)) {
        if (target.level === "DIRECTOR" && !actor.is_owner) return "Direktorni faqat loyiha egasi boshqaradi";
        return null;
    }
    if (target.createdById !== actor.id || target.level !== "WORKER") return "Faqat öz qöşgan Ishçilaringizni boshqara olasiz";
    return null;
}

/** Qaysi darajani bera oladi */
function levelAllowed(actor: Actor, level: string) {
    if (level === "DIRECTOR") return actor.is_owner;
    if (isDirector(actor)) return true;
    return level === "WORKER";
}

/** Berilayotgan huquqlar: tanish + daraja + bergan odamning öz huquqidan oşmaydi */
const permsFor = (actor: Actor, level: string, permissions: unknown) =>
    level === "DIRECTOR" ? [] : clipToCaps(cleanPermissions(permissions, level), grantCaps(actor));

async function uniqueLogin(base: string, exceptId?: number) {
    for (let i = 1; i < 1000; i++) {
        const login = i === 1 ? base : `${base}${i}`;
        const taken = await prisma.admins.findFirst({
            where: { login: { equals: login, mode: "insensitive" }, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
            select: { id: true },
        });
        if (!taken) return login;
    }
    return `${base}${Date.now() % 100000}`;
}

/** Xodim qöşiş oynasi uçun: bölimlar, bera oladigan huquqlar, darajalar va andozalar (çegaraga moslangan) */
export const getStaffMeta = async (req: Request, res: Response) => {
    const actor = actorOf(req);
    const caps = grantCaps(actor);
    const levels = (["DIRECTOR", "MANAGER", "WORKER"] as const).filter((l) => levelAllowed(actor, l));
    res.json({
        ok: true,
        sections: SECTIONS,
        grantable: Object.fromEntries(caps),
        levels,
        presets: {
            MANAGER: clipToCaps(LEVEL_PRESETS.MANAGER, caps),
            WORKER: clipToCaps(LEVEL_PRESETS.WORKER, caps),
        },
    });
};

export const getAdmins = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const actor = actorOf(req);
        const where = isDirector(actor) ? {} : { OR: [{ id: actor.id }, { createdById: actor.id }] };
        const admins = await prisma.admins.findMany({
            where,
            select: STAFF_SELECT,
            orderBy: [{ is_owner: "desc" }, { level: "asc" }, { createdAt: "asc" }],
        });
        return res.status(200).json(admins);
    } catch (error) {
        next(error);
    }
};

export const getAdminById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const actor = actorOf(req);
        const admin = await prisma.admins.findUnique({ where: { id: Number(req.params.id) }, select: STAFF_SELECT });
        if (!admin) return res.status(404).json({ ok: false, message: "Xodim topilmadi" });
        if (!isDirector(actor) && admin.id !== actor.id && admin.createdById !== actor.id) {
            return res.status(404).json({ ok: false, message: "Xodim topilmadi" });
        }
        return res.status(200).json(admin);
    } catch (error) {
        next(error);
    }
};

export const createAdmin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const actor = actorOf(req);
        const { password, level } = req.body;
        const name = String(req.body.name).trim();
        const lastName = String(req.body.lastName).trim();
        const phone = String(req.body.phone).trim();
        if (!levelAllowed(actor, level)) {
            return res.status(403).json({
                ok: false,
                message: level === "DIRECTOR" ? "Direktorni faqat loyiha egasi qöşadi" : "Siz faqat Ishçi qöşa olasiz",
            });
        }
        if (await prisma.admins.findUnique({ where: { phone }, select: { id: true } })) {
            return res.status(409).json({ ok: false, message: "Bu telefon raqami bilan xodim allaqaçon bor" });
        }
        const login = await uniqueLogin(req.body.login ? String(req.body.login).trim().toLowerCase() : loginBase(name, lastName));
        const created = await prisma.admins.create({
            data: {
                name,
                lastName,
                phone,
                login,
                level,
                permissions: permsFor(actor, level, req.body.permissions),
                password: await bcrypt.hash(password, 10),
                createdById: actor.id,
            },
            select: STAFF_SELECT,
        });
        return res.status(201).json({ ok: true, admin: created });
    } catch (error) {
        next(error);
    }
};

export const updateAdmin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const actor = actorOf(req);
        const id = Number(req.params.id);
        const target = await prisma.admins.findUnique({ where: { id }, select: TARGET_SELECT });
        if (!target) return res.status(404).json({ ok: false, message: "Xodim topilmadi" });
        const self = target.id === actor.id;
        const deny = self ? (target.is_owner ? "Ega öz ma'lumotlarini bu yerda özgartirmaydi" : null) : canManage(actor, target);
        if (deny) return res.status(403).json({ ok: false, message: deny });

        const { name, lastName, phone, password, level, permissions, login } = req.body;
        if (self && ((level !== undefined && level !== target.level) || permissions !== undefined)) {
            return res.status(403).json({ ok: false, message: "Öz darajangiz va huquqlaringizni özgartira olmaysiz" });
        }
        if (level !== undefined && !self && !levelAllowed(actor, level)) {
            return res.status(403).json({
                ok: false,
                message: level === "DIRECTOR" ? "Direktor darajasini faqat loyiha egasi beradi" : "Siz faqat Ishçi darajasini bera olasiz",
            });
        }
        if (phone) {
            const other = await prisma.admins.findFirst({ where: { phone: String(phone).trim(), NOT: { id } }, select: { id: true } });
            if (other) return res.status(409).json({ ok: false, message: "Bu telefon raqami boşqa xodimda" });
        }
        if (login) {
            const taken = await prisma.admins.findFirst({
                where: { login: { equals: String(login).trim(), mode: "insensitive" }, NOT: { id } },
                select: { id: true },
            });
            if (taken) return res.status(409).json({ ok: false, message: "Bu login band" });
        }

        const newLevel = level ?? target.level;
        const data: Record<string, unknown> = {};
        if (name !== undefined) data.name = String(name).trim();
        if (lastName !== undefined) data.lastName = String(lastName).trim();
        if (phone !== undefined) data.phone = String(phone).trim();
        if (login !== undefined) data.login = String(login).trim().toLowerCase();
        if (level !== undefined) data.level = level;
        if (!self && (permissions !== undefined || level !== undefined)) {
            data.permissions = permsFor(actor, newLevel, permissions ?? []);
        }
        if (password) {
            data.password = await bcrypt.hash(password, 10);
            data.refreshToken = null; // eski sessiya yangilanmaydi — qayta kiradi
        }
        const updated = await prisma.admins.update({ where: { id }, data, select: STAFF_SELECT });
        return res.status(200).json({ ok: true, admin: updated });
    } catch (error) {
        next(error);
    }
};

export const deleteAdmin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const actor = actorOf(req);
        const id = Number(req.params.id);
        if (id === actor.id) return res.status(400).json({ ok: false, message: "Özingizni öçira olmaysiz" });
        const target = await prisma.admins.findUnique({ where: { id }, select: TARGET_SELECT });
        if (!target) return res.status(404).json({ ok: false, message: "Xodim topilmadi" });
        const deny = canManage(actor, target);
        if (deny) return res.status(403).json({ ok: false, message: deny });
        await prisma.admins.delete({ where: { id } });
        return res.status(200).json({ ok: true, message: "Xodim öçirildi" });
    } catch (error) {
        next(error);
    }
};

export const getAdminMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
        return res.status(200).json({
            message: "Admin data retrieved successfully",
            ok: true,
            // amaldagi huquqlar (Ishçi uçun — Menejer çegarasi bilan)
            admin: { ...(req as any).admin, permissions: effectivePermissions((req as any).admin), createdBy: undefined },
        });
    } catch (error) {
        next(error);
    }
};

export const refreshAdminToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({ message: "Refresh token is required", ok: false });
        }

        const admin = await prisma.admins.findUnique({
            where: { refreshToken }
        });

        if (!admin) {
            return res.status(401).json({ message: "Invalid refresh token", ok: false });
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined");
        }

        const newToken = jwt.sign(
            { id: admin.id },
            jwtSecret,
            { expiresIn: "7d" }
        );

        const newRefreshToken = crypto.randomBytes(40).toString('hex');

        await prisma.admins.update({
            where: { id: admin.id },
            data: { refreshToken: newRefreshToken }
        });

        return res.status(200).json({
            message: "Token refreshed successfully",
            ok: true,
            token: newToken,
            refreshToken: newRefreshToken
        });
    } catch (error) {
        next(error);
    }
};
