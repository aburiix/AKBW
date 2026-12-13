import { prisma } from "../db/client.js";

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

export async function notifyOrderState(orderId: number, state: string) {
  const make = ORDER_TEXT[state];
  if (!make) return;
  const o = await prisma.orders
    .findUnique({ where: { id: orderId }, select: { user: { select: { telegramId: true } } } })
    .catch(() => null);
  const chat = o?.user?.telegramId;
  if (chat) await send(chat, make(orderId), "/orders");
}

export async function notifyShipmentState(shipmentId: number, state: string) {
  const make = SHIPMENT_TEXT[state];
  if (!make) return;
  const s = await prisma.shipment
    .findUnique({
      where: { id: shipmentId },
      select: { orderId: true, tracking_number: true, order: { select: { user: { select: { telegramId: true } } } } },
    })
    .catch(() => null);
  const chat = s?.order?.user?.telegramId;
  if (chat) await send(chat, make(s!.orderId, s!.tracking_number), "/orders");
}
