import { prisma } from "../db/client.js";
import { pushToUser, type PushText } from "./push.service.js";

/**
 * Mijozga do'kon boti orqali Telegram xabari (ilovadagi bildirishnoma kabi):
 * buyurtma to'landi / yo'lga chiqdi / yetib keldi / bekor qilindi.
 * Faqat Telegram'dan kirgan (telegramId bog'langan) mijozlarga; xato bo'lsa jim o'tadi — asosiy işni to'xtatmaydi.
 */
const token = () => (process.env.CHANNEL_BOT_TOKEN ?? "").replace(/['"\s]/g, "");
const SITE = (process.env.SITE_URL || "https://akbw.uz").replace(/\/$/, "");

const send = async (chatId: string, text: string, path: string) => {
  const t = token();
  if (!t) return;
  try {
    const r = await fetch(`https://api.telegram.org/bot${t}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: [[{ text: "📦 Buyurtmalarim", web_app: { url: `${SITE}/uz${path}` } }]] },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.warn(`[tg-mijoz] xabar yuborilmadi: ${r.status}`);
  } catch (e: any) {
    console.warn(`[tg-mijoz] xabar yuborilmadi: ${e?.message || e}`);
  }
};

const ORDER_TEXT: Record<string, (id: number) => string> = {
  PAID: (id) => `✅ <b>Buyurtma #${id} to'landi</b>\n\nRahmat! Buyurtmangizni tayyorlashni boşladik. Holati özgarganda şu yerga yozamiz.`,
  CANCELLED: (id) => `✖️ <b>Buyurtma #${id} bekor qilindi</b>\n\nSavollar bölsa — ilovadagi «Yordam» bölimiga yozing.`,
};

const SHIPMENT_TEXT: Record<string, (id: number, track?: string | null) => string> = {
  SENT: (id, track) => `🚚 <b>Buyurtma #${id} yölga çiqdi</b>\n\nBTS orqali yetkazilmoqda.${track ? `\nKuzatuv raqami: <code>${track}</code>` : ""}`,
  DELIVERED: (id) => `🎉 <b>Buyurtma #${id} yetib keldi</b>\n\nXaridingiz uçun rahmat! Mahsulotga baho qoldirsangiz — boşqalarga yordam beradi.`,
  CANCELLED: (id) => `✖️ <b>Buyurtma #${id} yetkazilişi bekor qilindi</b>\n\nTafsilotlar uçun «Yordam» bölimiga yozing.`,
};

/** Ilova push matni (qisqa, HTML'siz) — mijoz tilida */
type L = "uz" | "ru" | "en";
const ORDER_PUSH: Record<string, Record<L, (id: number) => PushText>> = {
  PAID: {
    uz: (id) => ({ title: `Buyurtma #${id} to'landi ✅`, body: "Rahmat! Tayyorlaşni boşladik." }),
    ru: (id) => ({ title: `Заказ #${id} оплачен ✅`, body: "Спасибо! Начали собирать заказ." }),
    en: (id) => ({ title: `Order #${id} paid ✅`, body: "Thank you! We've started preparing it." }),
  },
  CANCELLED: {
    uz: (id) => ({ title: `Buyurtma #${id} bekor qilindi`, body: "Savollar bölsa — «Yordam» bölimiga yozing." }),
    ru: (id) => ({ title: `Заказ #${id} отменён`, body: "Есть вопросы — напишите в «Помощь»." }),
    en: (id) => ({ title: `Order #${id} cancelled`, body: "Questions? Write to Help." }),
  },
};
const SHIPMENT_PUSH: Record<string, Record<L, (id: number) => PushText>> = {
  SENT: {
    uz: (id) => ({ title: `Buyurtma #${id} yölga çiqdi 🚚`, body: "BTS orqali yetkazilmoqda." }),
    ru: (id) => ({ title: `Заказ #${id} в пути 🚚`, body: "Доставляется через BTS." }),
    en: (id) => ({ title: `Order #${id} is on its way 🚚`, body: "Delivering via BTS." }),
  },
  DELIVERED: {
    uz: (id) => ({ title: `Buyurtma #${id} yetib keldi 🎉`, body: "Xaridingiz uçun rahmat! Baho qoldiring." }),
    ru: (id) => ({ title: `Заказ #${id} доставлен 🎉`, body: "Спасибо за покупку! Оставьте отзыв." }),
    en: (id) => ({ title: `Order #${id} delivered 🎉`, body: "Thanks for shopping! Leave a review." }),
  },
  CANCELLED: ORDER_PUSH.CANCELLED!,
};

export async function notifyOrderState(orderId: number, state: string) {
  const make = ORDER_TEXT[state];
  if (!make) return;
  const o = await prisma.orders
    .findUnique({ where: { id: orderId }, select: { user_id: true, user: { select: { telegramId: true } } } })
    .catch(() => null);
  if (!o) return;
  const chat = o.user?.telegramId;
  const push = ORDER_PUSH[state];
  await Promise.all([
    chat ? send(chat, make(orderId), "/orders") : null,
    push ? pushToUser(o.user_id, (l) => push[l](orderId), "/orders") : null,
  ]);
}

export async function notifyShipmentState(shipmentId: number, state: string) {
  const make = SHIPMENT_TEXT[state];
  if (!make) return;
  const s = await prisma.shipment
    .findUnique({
      where: { id: shipmentId },
      select: { orderId: true, tracking_number: true, order: { select: { user_id: true, user: { select: { telegramId: true } } } } },
    })
    .catch(() => null);
  if (!s) return;
  const chat = s.order?.user?.telegramId;
  const push = SHIPMENT_PUSH[state];
  await Promise.all([
    chat ? send(chat, make(s.orderId, s.tracking_number), "/orders") : null,
    push && s.order ? pushToUser(s.order.user_id, (l) => push[l](s.orderId), "/orders") : null,
  ]);
}
