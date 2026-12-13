import crypto from "crypto";

/**
 * Telegram Mini App ma'lumotlarini tekshirish (initData va requestContact javobi).
 * Telegram ularni do'kon boti kaliti bilan imzolaydi — soxtalashtirib bo'lmaydi.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Kalit: CHANNEL_BOT_TOKEN (do'kon boti; serverda allaqachon bor).
 */
const botToken = () => (process.env.CHANNEL_BOT_TOKEN ?? "").replace(/['"\s]/g, "");

/** Imzo to'g'ri va eskirmagan bo'lsa — maydonlar, aks holda null */
export function checkWebAppData(raw: unknown, maxAgeSec = 86400): Record<string, string> | null {
  if (typeof raw !== "string" || !raw || raw.length > 8192) return null;
  const token = botToken();
  if (!token) return null;
  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  const pairs: string[] = [];
  params.forEach((v, k) => {
    if (k !== "hash") pairs.push(`${k}=${v}`);
  });
  pairs.sort();
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const calc = crypto.createHmac("sha256", secret).update(pairs.join("\n")).digest("hex");
  if (!crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  const at = Number(params.get("auth_date"));
  if (!at || Date.now() / 1000 - at > maxAgeSec) return null;
  const out: Record<string, string> = {};
  params.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

const json = (v: string | undefined): any => {
  try {
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

/** initData dan Telegram foydalanuvchi ID si (imzo to'g'ri bo'lsa) */
export function telegramUserId(initData: unknown): string | null {
  const d = checkWebAppData(initData);
  const id = json(d?.user)?.id;
  return id ? String(id) : null;
}

/** requestContact javobidan telefon raqami (faqat raqamlar) — shu Telegram foydalanuvchisiniki bo'lsa */
export function telegramContactPhone(response: unknown, userId: string): string | null {
  const d = checkWebAppData(response, 600);
  const c = json(d?.contact);
  if (!c || String(c.user_id) !== userId) return null;
  const digits = String(c.phone_number ?? "").replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15 ? digits : null;
}

/** Sinov uchun: berilgan kalit bilan imzolash */
export function signWebAppData(fields: Record<string, string>, token: string): string {
  const pairs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort();
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const hash = crypto.createHmac("sha256", secret).update(pairs.join("\n")).digest("hex");
  const p = new URLSearchParams(fields);
  p.set("hash", hash);
  return p.toString();
}
