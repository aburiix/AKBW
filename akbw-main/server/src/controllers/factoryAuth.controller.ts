import { syncFactoryToSheet } from "../services/sheetsSync.service.js";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db/client.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { factoryStatusMessage, forgetFactoryStatus } from "../utils/factoryStatus.util.js";
import { uniqueLogin } from "../services/factoryCredentials.service.js";
import { encryptPii, passportHash } from "../utils/pii.util.js";

/**
 * Brendning o'zi ro'yxatdan o'tishi (ochiq). Hisob PENDING holatida yaratiladi —
 * admin tasdiqlamaguncha kabinetga kirib bo'lmaydi, shuning uchun token berilmaydi.
 */
export const registerFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const b = req.body ?? {};
        const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
        const name = str(b.name);
        const phone = str(b.phone);
        const address = str(b.address) || str(b.adress);

        // shu telefondan ko'rib chiqilayotgan ariza bo'lsa — takror yaratilmaydi
        const digits = phone.replace(/\D/g, "");
        const dup = await prisma.factories.findFirst({
            where: { status: "PENDING", phone: { contains: digits.slice(-9) } },
            select: { id: true },
        });
        if (dup) {
            return res.status(409).json({ ok: false, message: "Bu raqamdan ariza allaqaçon yuborilgan — admin körib çiqmoqda" });
        }

        // Bitta pasport — bitta hamkor (rad etilganlar hisobga olinmaydi)
        const pHash = b.legal_type === "JISMONIY" && b.passport ? passportHash(String(b.passport)) : null;
        if (pHash) {
            const same = await prisma.factories.findFirst({ where: { passport_hash: pHash, status: { not: "REJECTED" } }, select: { id: true } });
            if (same) return res.status(409).json({ ok: false, message: "Bu pasport bilan hamkor allaqaçon röyxatdan ötgan" });
        }

        // Login brend nomidan avtomatik; parol admin tasdiqlaganda yaratilib SMS bilan yuboriladi.
        // Hozircha tasodifiy (hech kim bilmaydi) — PENDING brend baribir kira olmaydi.
        const login = await uniqueLogin(name);
        const factory = await prisma.factories.create({
            data: {
                status: "PENDING",
                login,
                // oferta akseptining isboti
                terms_accepted_at: new Date(),
                terms_version: str(b.terms_version) || null,
                terms_accepted_ip: String(req.ip ?? "").slice(0, 64) || null,
                password: await bcrypt.hash(randomBytes(24).toString("hex"), 10),
                name,
                phone,
                address,
                // BTS filiali va to'lov sharti admin tasdiqlashda / keyin to'ldiriladi
                bts_region_code: "",
                bts_city_code: "",
                bts_branch_code: "",
                bank_name: str(b.bank_name) || null,
                bank_account: str(b.bank_account) || null,
                bank_mfo: str(b.bank_mfo) || null,
                // STIR / JShShIR — shartnoma (Didox) shu raqamga yuboriladi
                bank_inn: str(b.tax_id) || str(b.bank_inn) || null,
                legal_type: b.legal_type,
                legal_name: str(b.legal_name) || null,
                director_name: b.legal_type === "MCHJ" ? str(b.director_name) || null : null,
                // pasport bazada shifrlangan holda
                passport: pHash ? encryptPii(str(b.passport)) : null,
                passport_hash: pHash,
                self_employed: b.legal_type === "JISMONIY" && b.self_employed === true,
                pd_consent_at: new Date(),
                passport_consent_at: pHash && b.accept_passport === true ? new Date() : null,
            },
            select: { id: true, name: true, login: true, status: true },
        });

        void notifyNewApplication(factory.id, name, phone, `${LEGAL_LABEL[b.legal_type] ?? ""}: ${str(b.legal_name)}${b.legal_type === "MCHJ" ? `, direktor ${str(b.director_name)}` : ""}\nSTIR/JShShIR: ${str(b.tax_id)}`);

        syncFactoryToSheet(factory.id);
        return res.status(201).json({
            ok: true,
            status: factory.status,
            message: "Arizangiz qabul qilindi. Admin tasdiqlagaç login va parol telefoningizga SMS bilan keladi.",
            factory: { id: factory.id, name: factory.name },
        });
    } catch (error) {
        next(error);
    }
};

const LEGAL_LABEL: Record<string, string> = { MCHJ: "MChJ", YATT: "YaTT", JISMONIY: "Jismoniy shaxs" };

/** Yangi ariza haqida adminga Telegram xabar (sozlanmagan bo'lsa jim o'tadi) */
async function notifyNewApplication(id: number, name: string, phone: string, legal = "") {
    const token = process.env.CONTACT_TELEGRAM_TOKEN;
    const chatId = process.env.CONTACT_TELEGRAM_ID;
    if (!token || !chatId) return;
    try {
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text: `🆕 Yangi brend arizasi #${id}\nNomi: ${name}\nTelefon: ${phone}\n${legal}\n\nAdmin → Brendlar bo'limida tasdiqlang.`,
            }),
            signal: AbortSignal.timeout(8000),
        });
    } catch {
        // xabar ketmasa ham ariza saqlangan
    }
}

export const loginFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const login = typeof req.body?.login === "string" ? req.body.login.trim().toLowerCase() : "";
        const password = typeof req.body?.password === "string" ? req.body.password : "";

        const factory = login
            ? await prisma.factories.findFirst({ where: { login: { equals: login, mode: "insensitive" } }, omit: { password: false } })
            : null;

        // login bormi-yo'qmi oshkor qilinmaydi: ikkala holatda bir xil javob
        if (!factory || !(await bcrypt.compare(password, factory.password))) {
            return res.status(401).json({ message: "Login yoki parol noto'g'ri", ok: false });
        }

        if (factory.status !== "ACTIVE") {
            return res.status(403).json({
                ok: false,
                code: "FACTORY_INACTIVE",
                status: factory.status,
                message: factoryStatusMessage(factory.status, factory.reject_reason),
            });
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined in environment variables");
        }

        const token = jwt.sign({ id: factory.id, role: "factory" }, jwtSecret, { expiresIn: "30d" });

        return res.status(200).json({
            token,
            message: "Muvaffaqiyatli kirildi",
            ok: true,
            factory: {
                id: factory.id,
                name: factory.name,
                login: factory.login
            }
        });
    } catch (error) {
        next(error);
    }
};

export const getMeFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // @ts-ignore
        const factoryId = Number(req.user);

        const factory = await prisma.factories.findUnique({
            where: { id: factoryId }
        });

        if (!factory) {
            return res.status(404).json({ message: "Zavod topilmadi", ok: false });
        }

        // profil sahifasidagi hisoblagichlar
        const [products, published, orders, workers] = await Promise.all([
            prisma.products.count({ where: { factory_id: factoryId } }),
            prisma.products.count({ where: { factory_id: factoryId, status: "PUBLISHED" } }),
            prisma.orderItem.count({ where: { product: { factory_id: factoryId } } }),
            prisma.workers.count({ where: { factory_id: factoryId } }),
        ]);
        const missing = profileMissing(factory);
        if (workers === 0) missing.push("telegram"); // «Xabarchi» — HST botga ulanmagan
        return res.status(200).json({
            ok: true,
            factory,
            profile_missing: missing,
            verification: verificationOf(factory),
            limits: limitsOf(factory),
            stats: { products, published, orders, workers },
        });
    } catch (error) {
        next(error);
    }
};

/** Brend o'zi o'zgartira oladigan nom/logotip/login/parol — 30 kunda 1 marta; tezroq kerak bo'lsa admin o'zgartiradi */
const LIMIT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const nextAllowed = (d: Date | null | undefined): string | null =>
    d && d.getTime() + LIMIT_DAYS * DAY_MS > Date.now() ? new Date(d.getTime() + LIMIT_DAYS * DAY_MS).toISOString() : null;
const fmtDay = (iso: string) => {
    const d = new Date(iso);
    return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
};
const limitMessage = (what: string, iso: string) =>
    `${what} 30 kunda 1 marta özgartiriladi. Keyingi imkoniyat: ${fmtDay(iso)}. Oldinroq kerak bölsa — AKBW admini bilan boğlaning.`;

type LimitDates = { name_changed_at: Date | null; logo_changed_at: Date | null; login_changed_at: Date | null; password_changed_at: Date | null };
function limitsOf(f: LimitDates) {
    return {
        name: nextAllowed(f.name_changed_at),
        logo: nextAllowed(f.logo_changed_at),
        login: nextAllowed(f.login_changed_at),
        password: nextAllowed(f.password_changed_at),
    };
}

/** Savdo boshlashdan oldin to'ldirilishi kerak bo'lgan maydonlar */
function profileMissing(f: { bts_branch_code: string; bank_account: string | null; bank_mfo: string | null; bank_inn: string | null }) {
    const m: string[] = [];
    if (!f.bts_branch_code) m.push("bts");
    if (!f.bank_account || !f.bank_mfo || !f.bank_inn) m.push("bank");
    return m;
}

const BANK_FIELDS = ["bank_name", "bank_account", "bank_mfo", "bank_inn"] as const;
const PROFILE_FIELDS = ["name", "phone", "address", "logo", "description", "bts_region_code", "bts_city_code", "bts_branch_code", ...BANK_FIELDS] as const;
const NULLABLE = new Set<string>([...BANK_FIELDS, "logo", "description"]);

/** Brend o'z profilini tahrirlaydi. Bank rekvizitlari o'zgarsa — joriy parol so'raladi va adminga xabar boradi. */
export const updateMyFactory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.user);
        const current = await prisma.factories.findUnique({ where: { id }, omit: { password: false } });
        if (!current) return res.status(404).json({ ok: false, message: "Brend topilmadi" });

        const data: Record<string, string | null> = {};
        for (const k of PROFILE_FIELDS) {
            if (req.body[k] === undefined) continue;
            const v = String(req.body[k]).trim();
            data[k] = NULLABLE.has(k) ? v || null : v;
        }
        const bankChanged = BANK_FIELDS.some((k) => k in data && (data[k] ?? null) !== (current[k] ?? null));
        if (bankChanged) {
            const pw = typeof req.body.current_password === "string" ? req.body.current_password : "";
            if (!pw || !(await bcrypt.compare(pw, current.password))) {
                return res.status(403).json({ ok: false, code: "PASSWORD_REQUIRED", message: "Bank rekvizitlarini özgartiriş uçun joriy parolni toğri kiriting" });
            }
        }

        // nom va logotip — 30 kunda 1 marta (logotipni birinchi marta qo'yish cheklanmaydi)
        const stamps: Record<string, Date> = {};
        const now = new Date();
        if ("name" in data && data.name !== current.name) {
            const next = nextAllowed(current.name_changed_at);
            if (next) return res.status(429).json({ ok: false, code: "CHANGE_LIMIT", message: limitMessage("Brend nomi", next) });
            stamps.name_changed_at = now;
        }
        if ("logo" in data && (data.logo ?? null) !== (current.logo ?? null)) {
            if (current.logo) {
                const next = nextAllowed(current.logo_changed_at);
                if (next) return res.status(429).json({ ok: false, code: "CHANGE_LIMIT", message: limitMessage("Logotip", next) });
                stamps.logo_changed_at = now;
            }
        }

        const factory = await prisma.factories.update({ where: { id }, data: { ...data, ...stamps } });
        if (stamps.name_changed_at) {
            void notifyAdmin(`✏️ Brend nomini özgartirdi #${id}\n«${current.name}» → «${factory.name}»`);
        }
        if (bankChanged) {
            void notifyAdmin(`🏦 Brend bank rekvizitlarini özgartirdi #${id}\nBrend: ${factory.name}\nBank: ${factory.bank_name ?? "—"}\nHisob: ${factory.bank_account ?? "—"}\nMFO: ${factory.bank_mfo ?? "—"}, INN: ${factory.bank_inn ?? "—"}`);
        }
        const missing = profileMissing(factory);
        if ((await prisma.workers.count({ where: { factory_id: id } })) === 0) missing.push("telegram");
        return res.json({ ok: true, message: "Profil saqlandi", factory, profile_missing: missing, limits: limitsOf(factory) });
    } catch (error) {
        next(error);
    }
};

/** Parolni almashtirish: eski tokenlar (boshqa qurilmalar) bekor bo'ladi, shu qurilmaga yangi token */
export const changeMyPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.user);
        const f = await prisma.factories.findUnique({ where: { id }, omit: { password: false } });
        if (!f) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        if (!(await bcrypt.compare(String(req.body.current_password), f.password))) {
            return res.status(403).json({ ok: false, message: "Joriy parol notoğri" });
        }
        const nextPw = nextAllowed(f.password_changed_at);
        if (nextPw) return res.status(429).json({ ok: false, code: "CHANGE_LIMIT", message: limitMessage("Parol", nextPw) });
        if (req.body.current_password === req.body.new_password) {
            return res.status(400).json({ ok: false, message: "Yangi parol eskisidan farq qilsin" });
        }
        const changedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
        await prisma.factories.update({
            where: { id },
            data: { password: await bcrypt.hash(String(req.body.new_password), 10), password_changed_at: changedAt },
        });
        forgetFactoryStatus(id);
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) throw new Error("JWT_SECRET is not defined");
        const token = jwt.sign({ id, role: "factory" }, jwtSecret, { expiresIn: "30d" });
        return res.json({ ok: true, message: "Parol almaştirildi. Boşqa qurilmalardagi kiriş bekor qilindi.", token });
    } catch (error) {
        next(error);
    }
};

/** Loginni almashtirish: joriy parol bilan, 30 kunda 1 marta */
export const changeMyLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number(req.user);
        const f = await prisma.factories.findUnique({ where: { id }, omit: { password: false } });
        if (!f) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        if (!(await bcrypt.compare(String(req.body.current_password), f.password))) {
            return res.status(403).json({ ok: false, message: "Joriy parol notoğri" });
        }
        const newLogin = String(req.body.new_login).trim().toLowerCase();
        if (newLogin === f.login.toLowerCase()) {
            return res.status(400).json({ ok: false, message: "Yangi login hozirgisidan farq qilsin" });
        }
        const next = nextAllowed(f.login_changed_at);
        if (next) return res.status(429).json({ ok: false, code: "CHANGE_LIMIT", message: limitMessage("Login", next) });
        const taken = await prisma.factories.findFirst({
            where: { login: { equals: newLogin, mode: "insensitive" }, id: { not: id } },
            select: { id: true },
        });
        if (taken) return res.status(409).json({ ok: false, message: "Bu login band — boşqasini tanlang" });

        const factory = await prisma.factories.update({ where: { id }, data: { login: newLogin, login_changed_at: new Date() } });
        void notifyAdmin(`🔑 Brend loginini özgartirdi #${id} (${factory.name})\n${f.login} → ${newLogin}`);
        return res.json({ ok: true, message: "Login özgartirildi. Endi yangi login bilan kirasiz.", factory, limits: limitsOf(factory) });
    } catch (error) {
        next(error);
    }
};

async function notifyAdmin(text: string) {
    const token = process.env.CONTACT_TELEGRAM_TOKEN;
    const chatId = process.env.CONTACT_TELEGRAM_ID;
    if (!token || !chatId) return;
    try {
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text }),
            signal: AbortSignal.timeout(8000),
        });
    } catch {
        // xabar ketmasa ham saqlangan
    }
}

/**
 * Verifikatsiya = komissiya shartnomasi (Didox, ERI). Imzolanmaguncha mahsulot sotuvga chiqmaydi.
 * requisites_missing: shartnoma tuzish uchun kerakli rekvizitlar (STIR, bank, manzil).
 */
function verificationOf(f: {
    contract_signed_at: Date | null;
    contract_number: string | null;
    contract_requested_at: Date | null;
    bank_inn: string | null;
    bank_account: string | null;
    bank_mfo: string | null;
    bank_name: string | null;
    address: string;
}) {
    const requisites_missing: string[] = [];
    if (!f.bank_inn) requisites_missing.push("STIR (INN)");
    if (!f.bank_account || !f.bank_mfo || !f.bank_name) requisites_missing.push("bank rekvizitlari");
    if (!f.address?.trim()) requisites_missing.push("manzil");
    return {
        verified: !!f.contract_signed_at,
        signed_at: f.contract_signed_at,
        contract_number: f.contract_number,
        requested_at: f.contract_requested_at,
        requisites_missing,
    };
}

/** Brend: «shartnomani Didox orqali yuboring» — adminga xabar (1 soatda 1 marta) */
export const requestContract = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = Number((req as any).user);
        const f = await prisma.factories.findUnique({ where: { id } });
        if (!f) return res.status(404).json({ ok: false, message: "Brend topilmadi" });
        if (f.contract_signed_at) return res.json({ ok: true, message: "Şartnoma allaqaçon imzolangan", verification: verificationOf(f) });
        const v = verificationOf(f);
        if (v.requisites_missing.length) {
            return res.status(422).json({ ok: false, message: `Avval Profilda töldiring: ${v.requisites_missing.join(", ")}` });
        }
        if (f.contract_requested_at && Date.now() - f.contract_requested_at.getTime() < 60 * 60 * 1000) {
            return res.json({ ok: true, message: "Sörov yuborilgan — AKBW tez orada Didox orqali şartnoma yuboradi", verification: v });
        }
        const updated = await prisma.factories.update({ where: { id }, data: { contract_requested_at: new Date() } });
        void notifyAdmin(`📝 Brend şartnoma söramoqda #${id} (${f.name})\nSTIR: ${f.bank_inn}\nTelefon: ${f.phone}\n\nDidox orqali komissiya şartnomasini yuboring, imzolangaç Admin → Brendlar → «Şartnoma imzolandi».`);
        syncFactoryToSheet(id);
        return res.json({ ok: true, message: "Sörov yuborildi. AKBW Didox orqali şartnoma yuboradi — ERI kalitingiz bilan imzolang.", verification: verificationOf(updated) });
    } catch (error) {
        next(error);
    }
};

