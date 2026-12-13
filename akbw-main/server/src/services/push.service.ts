import { prisma } from "../db/client.js";
import { memberAgeGroup, type MemberLike } from "../utils/family.util.js";

/**
 * Ilova push-bildirishnomalari (Expo Push Service orqali Apple/Google'ga).
 * Telefon qulflangan yoki ilova yopiq bo'lsa ham keladi.
 * Turlar: buyurtma holati, admin e'loni, «siz istagan kiyimlar qo'shildi» (mos mijozlarga, kuniga 1 marta).
 * Ixtiyoriy EXPO_ACCESS_TOKEN — Expo hisobida «push security» yoqilgan bo'lsa.
 */

type Lang = "uz" | "ru" | "en";
export type PushText = { title: string; body: string };
export type PushKind = "order" | "news" | "match";
type Msg = PushText & { url?: string; kind: PushKind };

const API = "https://exp.host/--/api/v2/push/send";
/** Har bir tur uchun ovoz (keyin AKBW ovozlari bilan almashtiriladi; ilovaga joylangan fayl nomi) */
export const PUSH_SOUND: Record<PushKind, string> = { order: "default", news: "default", match: "default" };

const langOf = (l: string | null | undefined): Lang => (l === "ru" || l === "en" ? l : "uz");

/** Tokenlarga yuborish (100 tadan); o'chirilgan ilova tokenlari bazadan olib tashlanadi */
async function deliver(items: { token: string; msg: Msg }[]) {
  if (!items.length) return;
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  const key = (process.env.EXPO_ACCESS_TOKEN ?? "").trim();
  if (key) headers.Authorization = `Bearer ${key}`;
  for (let i = 0; i < items.length; i += 100) {
    const chunk = items.slice(i, i + 100);
    try {
      const r = await fetch(API, {
        method: "POST",
        headers,
        body: JSON.stringify(
          chunk.map(({ token, msg }) => ({
            to: token,
            title: msg.title,
            body: msg.body,
            sound: PUSH_SOUND[msg.kind],
            channelId: msg.kind,
            priority: "high",
            data: { url: msg.url ?? "/", kind: msg.kind },
          })),
        ),
        signal: AbortSignal.timeout(15000),
      });
      const j: any = await r.json().catch(() => null);
      const dead = (j?.data ?? [])
        .map((t: any, k: number) => (t?.details?.error === "DeviceNotRegistered" ? chunk[k]!.token : null))
        .filter(Boolean) as string[];
      if (dead.length) await prisma.pushToken.deleteMany({ where: { token: { in: dead } } });
      if (!r.ok) console.warn(`[push] Expo javobi ${r.status}`);
    } catch (e: any) {
      console.warn(`[push] yuborilmadi: ${e?.message || e}`);
    }
  }
}

/** Bitta mijozning hamma telefonlariga (har biri o'z tilida) */
export async function pushToUser(userId: string, make: (lang: Lang) => PushText, url: string, kind: PushKind = "order") {
  try {
    const tokens = await prisma.pushToken.findMany({ where: { userId }, select: { token: true, lang: true } });
    await deliver(tokens.map((t) => ({ token: t.token, msg: { ...make(langOf(t.lang)), url, kind } })));
  } catch (e: any) {
    console.warn(`[push] mijozga yuborilmadi: ${e?.message || e}`);
  }
}

/** Hammaga (admin e'loni) */
export async function pushBroadcast(title: string, body: string, url = "/notifications") {
  try {
    const tokens = await prisma.pushToken.findMany({ select: { token: true } });
    await deliver(tokens.map((t) => ({ token: t.token, msg: { title, body, url, kind: "news" } })));
  } catch (e: any) {
    console.warn(`[push] e'lon yuborilmadi: ${e?.message || e}`);
  }
}

// ——— «Siz istagan kiyimlar qo'shildi» ———

export interface ProductAudience {
  gender: string | null;
  age_groups: string[];
  price_tier: string | null;
}
type Member = MemberLike & { gender: string };

/**
 * Mahsulot mijozga (o'zi yoki oila a'zosi) aniq mosmi: jinsi to'g'ri keladi va yosh guruhi belgilangan bo'lib mos tushadi;
 * byudjet tanlangan bo'lsa — narx toifasi ham ichida. (Ilova va saytdagi lenta tartibi bilan bir xil mantiq, lekin qat'iyroq —
 * xabar faqat haqiqatan mos bo'lsa ketadi.)
 */
export function isStrongMatch(p: ProductAudience, members: Member[], budget: string[], now = new Date()): boolean {
  if (!members.length || !p.age_groups.length) return false;
  if (budget.length && p.price_tier && !budget.includes(p.price_tier)) return false;
  return members.some(
    (m) => (!p.gender || p.gender === "UNISEX" || p.gender === m.gender) && p.age_groups.includes(memberAgeGroup(m, now)),
  );
}

const MATCH_TEXT: Record<Lang, (name: string) => PushText> = {
  uz: (n) => ({ title: "AKBW: siz istagan kiyimlar qöşildi", body: `${n} — sizga va oilangizga mos. Körib çiqing 👀` }),
  ru: (n) => ({ title: "AKBW: добавили то, что вы искали", body: `${n} — подходит вам и вашей семье. Посмотрите 👀` }),
  en: (n) => ({ title: "AKBW: new arrivals you'll like", body: `${n} — a match for you and your family. Take a look 👀` }),
};
const PROMO_GAP_MS = 20 * 60 * 60 * 1000;

/** Yangi mahsulot sotuvga chiqqanda — unga mos, ilovasi bor mijozlarga (har biriga kuniga ko'pi bilan 1 ta) */
export async function pushNewProduct(productId: number) {
  try {
    const p = await prisma.products.findUnique({
      where: { id: productId },
      select: { status: true, gender: true, age_groups: true, price_tier: true, translations: { select: { lang: true, name: true } } },
    });
    if (!p || p.status !== "PUBLISHED") return;
    const since = new Date(Date.now() - PROMO_GAP_MS);
    const users = await prisma.user.findMany({
      where: {
        pushTokens: { some: {} },
        familyMembers: { some: {} },
        OR: [{ lastPromoPushAt: null }, { lastPromoPushAt: { lt: since } }],
      },
      select: {
        id: true,
        budget_tiers: true,
        familyMembers: { select: { gender: true, birth_year: true, birth_month: true } },
        pushTokens: { select: { token: true, lang: true } },
      },
    });
    const prod: ProductAudience = { gender: p.gender, age_groups: p.age_groups, price_tier: p.price_tier };
    const picked = users.filter((u) => isStrongMatch(prod, u.familyMembers as Member[], u.budget_tiers));
    if (!picked.length) return;
    const nameIn = (l: Lang) => p.translations.find((t) => t.lang === l)?.name || p.translations[0]?.name || "Yangi mahsulot";
    await prisma.user.updateMany({ where: { id: { in: picked.map((u) => u.id) } }, data: { lastPromoPushAt: new Date() } });
    await deliver(
      picked.flatMap((u) =>
        u.pushTokens.map((t) => {
          const l = langOf(t.lang);
          return { token: t.token, msg: { ...MATCH_TEXT[l](nameIn(l)), url: `/product/${productId}`, kind: "match" as const } };
        }),
      ),
    );
    console.log(`[push] mahsulot #${productId}: ${picked.length} ta mos mijozga yuborildi`);
  } catch (e: any) {
    console.warn(`[push] yangi mahsulot xabari: ${e?.message || e}`);
  }
}
