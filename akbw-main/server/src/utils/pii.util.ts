import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "crypto";

/**
 * Maxfiy shaxsiy ma'lumot (pasport) — bazada AES-256-GCM bilan shifrlangan holda saqlanadi.
 * Kalit: PII_KEY (64 hex belgi = 32 bayt) yoki, u bo'lmasa, JWT_SECRET dan HKDF bilan hosil qilinadi.
 * DIQQAT: kalit o'zgarsa eski yozuvlar ochilmaydi — JWT_SECRET ni almashtirishdan oldin PII_KEY o'rnating
 * (eski kalitni HKDF bilan hisoblab, o'sha qiymatni PII_KEY ga qo'yish kifoya).
 */
const PREFIX = "enc:v1:";

function key(): Buffer {
    const hex = process.env.PII_KEY?.trim();
    if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) return Buffer.from(hex, "hex");
    const base = process.env.JWT_SECRET;
    if (!base) throw new Error("PII kaliti yo'q: PII_KEY yoki JWT_SECRET o'rnatilmagan");
    return Buffer.from(hkdfSync("sha256", base, "akbw", "akbw-pii-v1", 32));
}

export function encryptPii(plain: string | null | undefined): string | null {
    if (!plain) return null;
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", key(), iv);
    const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
    return PREFIX + [iv, c.getAuthTag(), ct].map((b) => b.toString("base64")).join(":");
}

/** Shifrlangan qiymatni ochadi; eski (shifrlanmagan) yozuvni o'zicha qaytaradi; buzilgan bo'lsa null */
export function decryptPii(stored: string | null | undefined): string | null {
    if (!stored) return null;
    if (!stored.startsWith(PREFIX)) return stored;
    try {
        const [iv, tag, ct] = stored.slice(PREFIX.length).split(":").map((s) => Buffer.from(s, "base64"));
        const d = createDecipheriv("aes-256-gcm", key(), iv!);
        d.setAuthTag(tag!);
        return Buffer.concat([d.update(ct!), d.final()]).toString("utf8");
    } catch {
        return null;
    }
}

/** Ro'yxatda ko'rsatish uchun: AA1234567 → AA*****67 */
export function maskPassport(p: string | null | undefined): string | null {
    if (!p) return null;
    return p.length <= 4 ? "****" : p.slice(0, 2) + "*".repeat(p.length - 4) + p.slice(-2);
}

/** Bir xil pasport ikki marta ro'yxatdan o'tmasin — shifrlanmagan qiymatsiz solishtirish uchun xesh */
export function passportHash(p: string): string {
    return createHash("sha256").update(key()).update("|passport|").update(p.toUpperCase()).digest("hex");
}
