import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import {
    generateAuthenticationOptions,
    generateRegistrationOptions,
    verifyAuthenticationResponse,
    verifyRegistrationResponse,
    type AuthenticatorTransportFuture,
} from "@simplewebauthn/server";
import { prisma } from "../db/client.js";
import { getSheetsUrl, isSheetsUrl, setSheetsUrl, syncAllToSheet } from "../services/sheetsSync.service.js";
import { RP_NAME, isSetupUsed, isTarget, markSetupUsed, origins, phoneKey, putChallenge, rpId, takeChallenge } from "../utils/owner.util.js";

const secret = () => {
    const s = process.env.JWT_SECRET;
    if (!s) throw new Error("JWT_SECRET is not defined");
    return s;
};
const ua = (req: Request) => String(req.headers["user-agent"] ?? "").slice(0, 200);
const audit = (admin_id: number, action: string, target: string, req: Request) =>
    prisma.ownerAudit.create({ data: { admin_id, action, target, ip: String(req.ip ?? ""), user_agent: ua(req) } }).catch(() => {});
const transportsOf = (s: string): { transports: AuthenticatorTransportFuture[] } | {} =>
    s ? { transports: s.split(",") as AuthenticatorTransportFuture[] } : {};

/** Faqat ega (admin tokeni bilan) — yangi qurilmani (Touch ID) ulash: 1-qadam */
export const ownerRegisterOptions = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = (req as any).admin;
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        const existing = await prisma.ownerPasskey.findMany({ where: { admin_id: admin.id }, select: { credential_id: true, transports: true } });
        const options = await generateRegistrationOptions({
            rpName: RP_NAME,
            rpID: rpId(),
            userName: `AKBW ega — ${admin.name ?? ""}`.trim(),
            userDisplayName: `AKBW ega`,
            userID: new TextEncoder().encode(`akbw-owner-${admin.id}`),
            attestationType: "none",
            excludeCredentials: existing.map((c) => ({ id: c.credential_id, ...transportsOf(c.transports) })),
            authenticatorSelection: { residentKey: "required", userVerification: "required" },
        });
        return res.json({ ok: true, options, challenge_id: putChallenge(options.challenge, admin.id) });
    } catch (e) {
        next(e);
    }
};

/** 2-qadam: qurilma javobini tekshirib, ochiq kalitni saqlash */
export const ownerRegisterVerify = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = (req as any).admin;
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        const ch = takeChallenge(req.body?.challenge_id);
        if (!ch || ch.adminId !== admin.id) return res.status(400).json({ ok: false, message: "Vaqt tugadi, qayta urinib köring" });
        const v = await verifyRegistrationResponse({
            response: req.body?.response,
            expectedChallenge: ch.challenge,
            expectedOrigin: origins(),
            expectedRPID: rpId(),
            requireUserVerification: true,
        }).catch(() => null);
        if (!v?.verified || !v.registrationInfo) return res.status(400).json({ ok: false, message: "Touch ID tasdiqlanmadi" });
        const c = v.registrationInfo.credential;
        await prisma.ownerPasskey.create({
            data: {
                admin_id: admin.id,
                credential_id: c.id,
                public_key: Buffer.from(c.publicKey),
                counter: BigInt(c.counter),
                transports: (c.transports ?? []).join(","),
                device_name: String(req.body?.device_name ?? "").slice(0, 60) || ua(req).slice(0, 60),
            },
        });
        void audit(admin.id, "passkey_added", "", req);
        return res.json({ ok: true, message: "Touch ID ulandi. Endi admin, hamkor kabineti va akbw.uz ga u bilan kirasiz." });
    } catch (e) {
        next(e);
    }
};

/** Ega qurilmalari ro'yxati va o'chirish (admin tokeni bilan) */
export const ownerPasskeys = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = (req as any).admin;
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        const list = await prisma.ownerPasskey.findMany({
            where: { admin_id: admin.id },
            select: { id: true, device_name: true, createdAt: true, last_used_at: true },
            orderBy: { createdAt: "asc" },
        });
        return res.json({ ok: true, data: list });
    } catch (e) {
        next(e);
    }
};
export const ownerDeletePasskey = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = (req as any).admin;
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        const r = await prisma.ownerPasskey.deleteMany({ where: { id: Number(req.params.id), admin_id: admin.id } });
        if (r.count) void audit(admin.id, "passkey_removed", String(req.params.id), req);
        return res.json({ ok: true });
    } catch (e) {
        next(e);
    }
};

/** Kirish: 1-qadam (ochiq) — qurilmadan Touch ID so'rash */
export const ownerLoginOptions = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        // hali birorta qurilma ulanmagan bo'lsa — brauzer oynasini ochmasdan yo'l-yo'riq
        if ((await prisma.ownerPasskey.count()) === 0)
            return res.json({ ok: false, code: "NO_PASSKEY", message: "Touch ID hali ulanmagan. Avval admin.akbw.uz ga parol bilan kiring → menyuda «Touch ID (ega)» → «Şu qurilmani ulaş»." });
        const options = await generateAuthenticationOptions({ rpID: rpId(), userVerification: "required" });
        return res.json({ ok: true, options, challenge_id: putChallenge(options.challenge) });
    } catch (e) {
        next(e);
    }
};

/**
 * Kirish: 2-qadam — Touch ID javobini tekshirib, qayerga kirilayotganiga qarab token beradi:
 *  target=admin   → admin tokeni (odatdagi login javobi bilan bir xil)
 *  target=factory → ega tokeni (12 soat) + brendlar ro'yxati; brend tanlangach /owner/factory-token
 *  target=site    → akbw.uz dagi o'z mijoz hisobi (telefon raqami admin raqami bilan bir xil)
 */
export const ownerLoginVerify = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const target = req.body?.target;
        if (!isTarget(target)) return res.status(400).json({ ok: false, message: "Noto'g'ri so'rov" });
        const ch = takeChallenge(req.body?.challenge_id);
        if (!ch) return res.status(400).json({ ok: false, message: "Vaqt tugadi, qayta urinib köring" });
        const response = req.body?.response;
        const cred = typeof response?.id === "string"
            ? await prisma.ownerPasskey.findUnique({ where: { credential_id: response.id }, include: { admin: { include: { access: true } } } })
            : null;
        if (!cred || !cred.admin.is_owner) return res.status(401).json({ ok: false, message: "Bu qurilma loyiha egasiniki emas" });

        const v = await verifyAuthenticationResponse({
            response,
            expectedChallenge: ch.challenge,
            expectedOrigin: origins(),
            expectedRPID: rpId(),
            requireUserVerification: true,
            credential: {
                id: cred.credential_id,
                publicKey: new Uint8Array(cred.public_key),
                counter: Number(cred.counter),
                ...transportsOf(cred.transports),
            },
        }).catch(() => null);
        if (!v?.verified) return res.status(401).json({ ok: false, message: "Touch ID tasdiqlanmadi" });
        await prisma.ownerPasskey.update({
            where: { id: cred.id },
            data: { counter: BigInt(v.authenticationInfo.newCounter), last_used_at: new Date() },
        });

        const admin = cred.admin;
        if (target === "admin") {
            const token = jwt.sign({ id: admin.id }, secret(), { expiresIn: "30d" });
            const refreshToken = crypto.randomBytes(40).toString("hex");
            await prisma.admins.update({ where: { id: admin.id }, data: { refreshToken } });
            void audit(admin.id, "login", "admin", req);
            return res.json({
                ok: true,
                token,
                refreshToken,
                admin: { id: admin.id, name: admin.name, lastName: admin.lastName, phone: admin.phone, role: admin.role, access: admin.access, is_owner: true },
            });
        }

        if (target === "site") {
            const user = await prisma.user.findFirst({ where: { phone: { endsWith: phoneKey(admin.phone) } } });
            if (!user) return res.status(404).json({ ok: false, message: "akbw.uz da sizning raqamingiz bilan hisob yöq. Avval telefon orqali bir marta röyxatdan öting." });
            const refreshToken = crypto.randomBytes(40).toString("hex");
            await prisma.user.update({ where: { id: user.id }, data: { refreshToken } });
            const token = jwt.sign({ id: user.id }, secret(), { expiresIn: "7d" });
            void audit(admin.id, "login", "site", req);
            return res.json({ ok: true, token, refreshToken, message: "Xuş kelibsiz" });
        }

        // factory: ega tokeni — faqat brend tanlash uchun
        const ownerToken = jwt.sign({ id: admin.id, role: "owner" }, secret(), { expiresIn: "12h" });
        const factories = await prisma.factories.findMany({
            where: { status: "ACTIVE" },
            select: { id: true, name: true, logo: true, legal_type: true },
            orderBy: { name: "asc" },
        });
        void audit(admin.id, "login", "hst", req);
        return res.json({ ok: true, owner_token: ownerToken, factories });
    } catch (e) {
        next(e);
    }
};

/** Ega tanlagan brend kabinetiga token (har bir kirish jurnalga yoziladi) */
export const ownerFactoryToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const raw = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
        let d: any = null;
        try {
            d = jwt.verify(raw, secret());
        } catch {
            /* pastda 401 */
        }
        if (!d || d.role !== "owner") return res.status(401).json({ ok: false, message: "Qayta Touch ID bilan kiring" });
        const admin = await prisma.admins.findUnique({ where: { id: Number(d.id) }, select: { id: true, is_owner: true } });
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });

        const factory = await prisma.factories.findUnique({ where: { id: Number(req.body?.factory_id) } });
        if (!factory || factory.status !== "ACTIVE") return res.status(404).json({ ok: false, message: "Faol brend topilmadi" });
        const token = jwt.sign({ id: factory.id, role: "factory", owner: admin.id }, secret(), { expiresIn: "12h" });
        void audit(admin.id, "enter_factory", `${factory.id} ${factory.name}`, req);
        return res.json({ ok: true, token, message: "Muvaffaqiyatli kirildi", factory: { id: factory.id, name: factory.name, login: factory.login, status: factory.status } });
    } catch (e) {
        next(e);
    }
};

/** Admin: ega harakatlari jurnali (oxirgi 200 ta) */
export const ownerAuditList = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = (req as any).admin;
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        const data = await prisma.ownerAudit.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
        return res.json({ ok: true, data });
    } catch (e) {
        next(e);
    }
};

/**
 * Bir martalik ulash havolasi tokeni (role "owner-setup", 15 daqiqa) — admin paroli kerak emas.
 * req.admin ni o'rnatadi; ownerRegisterOptions / ownerRegisterVerify shu bilan ishlaydi.
 */
export const ownerSetupAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const raw = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
        let d: any = null;
        try {
            d = jwt.verify(raw, secret());
        } catch {
            /* pastda */
        }
        if (!d || d.role !== "owner-setup" || typeof d.jti !== "string" || isSetupUsed(d.jti))
            return res.status(401).json({ ok: false, message: "Havola eskirgan yoki ishlatilgan. Yangisini söraşing." });
        const admin = await prisma.admins.findUnique({ where: { id: Number(d.id) }, include: { access: true } });
        if (!admin?.is_owner) return res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        (req as any).admin = admin;
        (req as any).setupJti = { jti: d.jti, exp: Number(d.exp) * 1000 };
        next();
    } catch (e) {
        next(e);
    }
};

/** Ulash muvaffaqiyatli bo'lsa havola yopiladi */
export const ownerSetupVerify = async (req: Request, res: Response, next: NextFunction) => {
    const s = (req as any).setupJti as { jti: string; exp: number };
    const json = res.json.bind(res);
    res.json = (body: any) => {
        if (body?.ok) markSetupUsed(s.jti, s.exp);
        return json(body);
    };
    return ownerRegisterVerify(req, res, next);
};

/* ---------------- Google Sheets (faqat ega) ---------------- */
const ownerOnly = (req: Request, res: Response) => {
    const admin = (req as any).admin;
    if (!admin?.is_owner) {
        res.status(403).json({ ok: false, message: "Faqat loyiha egasi uçun" });
        return null;
    }
    return admin as { id: number };
};

/** Holat: ulanganmi (havolaning özi qaytarilmaydi — u kalit kabi) */
export const ownerSheetsGet = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!ownerOnly(req, res)) return;
        const url = await getSheetsUrl();
        return res.json({ ok: true, connected: !!url, hint: url ? `…${url.slice(-10)}` : null });
    } catch (e) {
        next(e);
    }
};

/** Havolani saqlash: avval jadvalga hamma qatorlarni yuborib tekshiradi; bo'sh qiymat — uzish */
export const ownerSheetsSet = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const admin = ownerOnly(req, res);
        if (!admin) return;
        const url = String(req.body?.url ?? "").trim();
        if (!url) {
            await setSheetsUrl(null);
            await audit(admin.id, "sheets_disconnected", "", req);
            return res.json({ ok: true, message: "Google Sheets uzildi" });
        }
        if (!isSheetsUrl(url))
            return res.status(400).json({ ok: false, message: "Havola https://script.google.com/macros/s/…/exec körinişida bölişi kerak (Deploy → Web app)" });
        const r = await syncAllToSheet(url);
        if (!r.ok) return res.status(400).json({ ok: false, message: `Jadvalga yozib bölmadi: ${r.error}` });
        await setSheetsUrl(url);
        await audit(admin.id, "sheets_connected", "", req);
        return res.json({ ok: true, message: `Ulandi — jadvalga ${r.count ?? 0} ta qator yozildi` });
    } catch (e) {
        next(e);
    }
};

/** Hammasini qayta yuborish */
export const ownerSheetsSync = async (req: Request, res: Response, next: NextFunction) => {
    try {
        if (!ownerOnly(req, res)) return;
        const r = await syncAllToSheet();
        if (!r.ok) return res.status(400).json({ ok: false, message: r.error });
        return res.json({ ok: true, message: `Yangilandi — ${r.count ?? 0} ta qator` });
    } catch (e) {
        next(e);
    }
};
