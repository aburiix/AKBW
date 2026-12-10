/**
 * Brend ro'yxatdan o'tishi: login avtomatik (brend nomidan), parol admin tasdiqlaganda yaratilib SMS bilan yuboriladi.
 * Toza funksiyalar — bazaga tegmaydi (testlar: test/factoryCredentials.test.ts).
 */
import { randomInt } from "node:crypto";

const TRANSLIT: Record<string, string> = {
    ö: "o", ğ: "g", ş: "sh", ç: "ch", ü: "u", ı: "i",
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l",
    м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh",
    щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h",
};

/** Brend nomidan login asosi: lotin kichik harf/raqam, 3–24 belgi ("Zarina Style" → "zarinastyle") */
export function loginBase(name: string): string {
    const s = name
        .toLowerCase()
        .split("")
        .map((c) => TRANSLIT[c] ?? c)
        .join("")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 24);
    return s.length >= 3 ? s : `brend${s}`;
}

/** Band bo'lmagan birinchi login: base, base2, base3, … */
export function pickLogin(base: string, taken: Set<string>): string {
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
}

// adashtiradigan belgilarsiz (0/O, 1/l/I)
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Tasodifiy parol (kriptografik), harf va raqam aralash */
export function generatePassword(length = 10): string {
    for (;;) {
        let p = "";
        for (let i = 0; i < length; i++) p += ALPHABET[randomInt(ALPHABET.length)];
        if (/[a-zA-Z]/.test(p) && /\d/.test(p)) return p;
    }
}

/** SMS matni (Eskiz: maxsus harflarsiz — bitta SMS ga sig'sin) */
export function credentialsSms(login: string, password: string): string {
    return `AKBW: hamkorlik arizangiz tasdiqlandi. Login: ${login} Parol: ${password} Kirish: hamkor.akbw.uz. Profilda shartnomani imzolang.`;
}
