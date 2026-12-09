import { randomBytes } from "crypto";

/**
 * Loyiha egasi — Touch ID / Face ID (passkey, WebAuthn) bilan kirish sozlamalari.
 * rpID = akbw.uz — bitta passkey admin.akbw.uz, hamkor.akbw.uz va akbw.uz da ishlaydi.
 */
export const RP_NAME = "AKBW";
export const rpId = () => process.env.WEBAUTHN_RP_ID?.trim() || "akbw.uz";
export const origins = (): string[] =>
    (process.env.WEBAUTHN_ORIGINS?.trim() || "https://akbw.uz,https://www.akbw.uz,https://hamkor.akbw.uz,https://admin.akbw.uz")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

/** Kirish qayerga: admin panel, HST (brend kabineti) yoki akbw.uz */
export type OwnerTarget = "admin" | "factory" | "site";
export const isTarget = (v: unknown): v is OwnerTarget => v === "admin" || v === "factory" || v === "site";

/** Bir martalik challenge (5 daqiqa). Bitta server jarayoni — xotirada yetarli */
const TTL = 5 * 60 * 1000;
const store = new Map<string, { challenge: string; adminId: number | undefined; exp: number }>();

export function putChallenge(challenge: string, adminId?: number): string {
    const now = Date.now();
    for (const [k, v] of store) if (v.exp < now) store.delete(k);
    if (store.size > 5000) store.clear(); // hujumga qarshi chegara
    const id = randomBytes(18).toString("base64url");
    store.set(id, { challenge, adminId, exp: now + TTL });
    return id;
}

/** Bir marta olinadi (qayta ishlatib bo'lmaydi) */
export function takeChallenge(id: unknown): { challenge: string; adminId: number | undefined } | null {
    if (typeof id !== "string") return null;
    const v = store.get(id);
    store.delete(id);
    if (!v || v.exp < Date.now()) return null;
    return { challenge: v.challenge, adminId: v.adminId };
}

/** Telefonlarni solishtirish uchun: oxirgi 9 raqam */
export const phoneKey = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-9);

/**
 * Parolsiz birinchi ulash: serverda (docker exec) 15 daqiqalik JWT { role: "owner-setup", id, jti } yaratiladi
 * va to'g'ridan-to'g'ri egasining brauzerida ochiladi. Bir marta ishlatiladi (jti xotirada belgilanadi).
 */
const usedSetup = new Map<string, number>();
export function markSetupUsed(jti: string, exp: number) {
    const now = Date.now();
    for (const [k, v] of usedSetup) if (v < now) usedSetup.delete(k);
    usedSetup.set(jti, exp);
}
export const isSetupUsed = (jti: string) => usedSetup.has(jti);
