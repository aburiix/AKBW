/**
 * Brendga login-parol berish: admin arizani tasdiqlaganda (yoki «qayta yuborish») yangi parol yaratiladi
 * va brend telefoniga SMS (Eskiz) bilan yuboriladi. Parol bazada faqat hash holida saqlanadi.
 * SMS ketmasa — parol admin javobida bir marta qaytariladi (brendga o'zi yetkazadi).
 */
import bcrypt from "bcryptjs";
import { prisma } from "../db/client.js";
import smsService from "./sms.service.js";
import { credentialsSms, generatePassword, loginBase, pickLogin } from "../utils/factoryCredentials.util.js";
import { forgetFactoryStatus } from "../utils/factoryStatus.util.js";

/** Brend nomidan band bo'lmagan login */
export async function uniqueLogin(name: string): Promise<string> {
    const base = loginBase(name);
    const rows = await prisma.factories.findMany({
        where: { login: { startsWith: base, mode: "insensitive" } },
        select: { login: true },
    });
    return pickLogin(base, new Set(rows.map((r) => r.login.toLowerCase())));
}

export type IssuedCredentials = {
    login: string;
    phone: string;
    sms_sent: boolean;
    /** faqat SMS ketmaganda — admin brendga o'zi yetkazadi */
    password?: string;
    sms_error?: string;
};

export async function issueCredentials(factoryId: number): Promise<IssuedCredentials> {
    const f = await prisma.factories.findUnique({ where: { id: factoryId }, select: { login: true, phone: true } });
    if (!f) throw new Error("Brend topilmadi");
    const password = generatePassword();
    await prisma.factories.update({
        where: { id: factoryId },
        // eski parol bilan berilgan tokenlar bekor bo'ladi
        data: { password: await bcrypt.hash(password, 10), password_changed_at: new Date() },
    });
    forgetFactoryStatus(factoryId);
    try {
        await smsService.sendSms({ phone_number: f.phone, message: credentialsSms(f.login, password) });
        await prisma.factories.update({ where: { id: factoryId }, data: { credentials_sent_at: new Date() } });
        return { login: f.login, phone: f.phone, sms_sent: true };
    } catch (e: any) {
        const detail = e?.response?.data?.message || e?.message || "SMS yuborilmadi";
        return { login: f.login, phone: f.phone, sms_sent: false, password, sms_error: String(detail) };
    }
}
