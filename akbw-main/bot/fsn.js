import axios from "axios";
import { botMenu, cabinetButton } from "./buttons.js";

const BASE_URL = (process.env.API_URL || "https://api.akbw.uz/api") + "/bot";

// Server /api/bot yo'llari faqat shu maxfiy kalit bilan javob beradi (bot.env va server.env da bir xil)
const api = axios.create({ timeout: 15000 });
api.interceptors.request.use((cfg) => {
  cfg.headers["X-Bot-Secret"] = process.env.BOT_API_SECRET || "";
  return cfg;
});

// «Xabarchi»: hamkor kabinetidagi link (yoki undagi kod) — AKBW-XXXXXXXXXX (eski: HST-…)
const LINK_CODE_RE = /(?:AKBW|HST)-[A-Z0-9]{10}/i;

const ASK_LINK =
  "Assalomu alaykum! 👋\n\nBu — AKBW | HAMKOR, AKBW sotuvchilari boti. Yangi buyurtmalar haqida shu yerga xabar keladi.\n\n" +
  "Ulaş uçun:\n1. Pastdagi «Kabinetni oçiş» tugmasi bilan hamkor kabinetiga kiring\n2. Profil → «Xabarchi» bölimidan linkni nusxalang\n3. Linkni şu yerga yuboring 👇";

// Ulangan akkauntlar 60 s eslab qolinadi: har xabar/tugmada serverga so'rov ketmaydi.
// Faqat «ulangan» natija keshlanadi — yangi ulangan odam darhol taniladi.
const WORKER_TTL = 60_000;
const workerSeen = new Map();
const isWorkerTg = async (tgId) => {
  const at = workerSeen.get(tgId);
  if (at && Date.now() - at < WORKER_TTL) return true;
  try {
    const r = await api.get(`${BASE_URL}/isWorker?tg_id=${tgId}`);
    const ok = r.data?.status == 200;
    if (ok) workerSeen.set(tgId, Date.now());
    else workerSeen.delete(tgId);
    return ok;
  } catch {
    workerSeen.delete(tgId);
    return false;
  }
};

/** Linkni server orqali tekshirib, Telegram'ni brendga ulaydi */
const linkWithCode = async (ctx, codeText) => {
  try {
    const r = await api.post(`${BASE_URL}/link`, {
      tg_id: ctx.from.id,
      code: codeText,
      name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "),
      username: ctx.from.username || "",
    });
    workerSeen.set(ctx.from.id, Date.now());
    const name = r.data?.factory_name || "brendingiz";
    await ctx.reply(
      r.data?.already
        ? `✅ Siz allaqaçon «${name}» brendiga ulangansiz.`
        : `✅ Ulandi! Endi «${name}» brendiga tuşgan buyurtmalar haqida şu yerga xabar keladi.`,
      botMenu,
    );
  } catch (error) {
    const msg = error?.response?.data?.message || "Ulab bölmadi. Birozdan keyin qayta uriniş.";
    await ctx.reply(`❌ ${msg}`);
  }
};

const start = async (ctx) => {
  // t.me/<bot>?start=AKBW-... — link bosilganda kod start bilan keladi
  const payload = ctx.startPayload || "";
  if (LINK_CODE_RE.test(payload)) return linkWithCode(ctx, payload);
  if (await isWorkerTg(ctx.from.id)) {
    return ctx.reply("Assalomu alaykum! 👋\n\n📦 Bugungi buyurtmalar — kunlik buyurtmalar\n📊 Hisobotlar — yuborilganlar tarixi", botMenu);
  }
  return ctx.reply(ASK_LINK, cabinetButton);
};

/** /kabinet — HST kabinetini Telegram ichida oçadi (kiriş: login va parol) */
const cabinet = (ctx) =>
  ctx.reply("📊 AKBW | HAMKOR kabineti — mahsulotlar, buyurtmalar, tölovlar.\nBirinçi marta login va parol bilan kirasiz.", cabinetButton);

const help = (ctx) => {
  ctx.reply(`🤖 Yordam\n\nQuyidagi buyruqlardan foydalanishingiz mumkin:\n\n/start - Botni boshlash\n/bugungi_buyurtmalar - Bugungi buyurtmalarni ko'rish\n/hisobotlar - Yuborilgan buyurtmalar tarixi\n/help - Yordam olish\n\nYuk holatini yangilash uchun inline tugmalardan foydalaning.`);
};

const info = (ctx) => {
  ctx.reply(`ℹ️ Ma'lumot\n\nBu bot fabrika ishchilari uchun yuklarni boshqarish tizimi.\n\nFunksiyalar:\n- Yangi buyurtmalarni ko'rish\n- Yuk holatini yangilash\n- Buyurtmalar tarixini ko'rish\n\nSizning Telegram ID: ${ctx.from.id}`);
};

const text = (ctx) => {
  ctx.reply("Iltimos, buyruqlardan foydalaning yoki /help yozing.", botMenu);
};

const orders = async (ctx) => {
  try {
    const response = await api.get(`${BASE_URL}/orders?tg_id=${ctx.from.id}`);
    console.log("orders response: ", response.data);
    const shipments = response.data || [];

    if (shipments.length > 0) {
      let message = `Bugungi buyurtmalar (${shipments.length} ta):\n\n`;
      shipments.forEach((shipment, index) => {
        const user = shipment.order.user;
        message += `${index + 1}. Buyurtma #${shipment.order.id}\n`;
        message += `   Mijoz: ${user?.name || ""} ${user?.lastName || ""}\n`;
        message += `   Telefon: ${user?.phone || ""}\n`;
        message += `   Umumiy summa: ${shipment.orderItems.reduce((acc, item) => acc + item.price * item.quantity, 0)} so'm\n`;
        message += `   Mahsulotlar:\n`;
        shipment.orderItems.forEach((item) => {
          message += `     - ${item.product?.translations?.[0]?.name || "Mahsulot"} (${item.quantity} ta, ${item.price} so'm)\n`;
        });
        message += `\n`;
      });
      ctx.reply(message);
    } else {
      ctx.reply("Bugun hech qanday buyurtma yo'q.");
    }
  } catch (error) {
    console.error(error);
    ctx.reply("Buyurtmalarni olishda xatolik yuz berdi.");
  }
};

const history = async (ctx) => {
  try {
    const response = await api.get(
      `${BASE_URL}/history?tg_id=${ctx.from.id}`,
    );

    const shipments = response.data || [];
    if(shipments.length > 0) {
let message = `Hisobotlar (${shipments.length} ta):\n\n`;
        shipments.forEach((shipment, index) => {
          const user = shipment.order.shipment;
          message += `${index + 1}. Buyurtma #${shipment.order.id}\n`;
          message += `   Mijoz: ${user?.name || ""} ${user?.lastName || ""}\n`;
          message += `   Telefon: ${user?.phone || ""}\n`;
          message += `   Umumiy summa: ${shipment.orderItems.reduce((acc, item) => acc + item.price * item.quantity, 0)} so'm\n`;
          message += `   Vaqt: ${new Date(shipment.createdAt).toLocaleDateString("uz-UZ")}\n`;
          message += `   Mahsulotlar:\n`;
          shipment.orderItems.forEach((item) => {
            message += `     - ${item.product?.translations?.[0]?.name || "Mahsulot"} (${item.quantity} ta, ${item.price} so'm)\n`;
          });
          message += `\n`;
        });
        ctx.reply(message);
    }else {
      ctx.reply("Hozircha hisobotlar mavjud emas.");
    }
  } catch (error) {
    console.error(error);
    ctx.reply("Hisobotlarni olishda xatolik yuz berdi.");
  }
};

const checkWorker = async (ctx, next) => {
  // /start va link yuborish — ulanmagan foydalanuvchiga ham ochiq
  const msgText = ctx.message?.text || "";
  if (msgText.startsWith("/start") || msgText.startsWith("/kabinet")) return next();
  if (LINK_CODE_RE.test(msgText)) return linkWithCode(ctx, msgText);
  if (!ctx.from) return;
  if (await isWorkerTg(ctx.from.id)) return next();
  // ulanmagan: linkni so'raymiz
  if (ctx.callbackQuery) return ctx.answerCbQuery("Avval hamkor kabinetidagi link orqali ulaning");
  return ctx.reply(ASK_LINK, cabinetButton);
};


const handleCallbackQuery = async (ctx) => {
  try {
    const callbackData = ctx.callbackQuery.data;
    console.log("Callback data:", callbackData);

    if (callbackData.startsWith("accept_") || callbackData.startsWith("reject_")) {
      const [action, orderId] = callbackData.split("_");

      if (!orderId || isNaN(orderId)) {
        await ctx.answerCbQuery("Invalid order ID");
        return;
      }

      const response = await api.post(`${BASE_URL}/order-action`, {
        tg_id: ctx.from.id,
        order_id: parseInt(orderId),
        action: action,
      });

      if (response.data.ok) {
        await ctx.answerCbQuery(
          `Buyurtma ${action === "accept" ? "qabul qilindi" : "rad etildi"}`,
        );

        try {
          await ctx.editMessageText(
            `${ctx.callbackQuery.message.text}\n\n✅ ${action === "accept" ? "Qabul qilindi" : "Rad etildi"} - ${new Date().toLocaleString("uz-UZ")}`,
            { reply_markup: { inline_keyboard: [] } },
          );
        } catch (editError) {
        }
      } else {
        await ctx.answerCbQuery(
          `Xatolik: ${response.data.error || "Noma'lum xatolik"}`,
        );
      }
      return;
    }

    if (callbackData.startsWith("ready_to_bts_")) {
      const shipmentId = callbackData.replace("ready_to_bts_", "");
      await handleShipmentStatusUpdate(ctx, shipmentId, "READY_FOR_BTS");
      return;
    }

    if (callbackData.startsWith("mark_sent_")) {
      const shipmentId = callbackData.replace("mark_sent_", "");
      await handleShipmentStatusUpdate(ctx, shipmentId, "SENT");
      return;
    }

    if (callbackData.startsWith("cancel_")) {
      const shipmentId = callbackData.replace("cancel_", "");
      await handleShipmentStatusUpdate(ctx, shipmentId, "CANCELLED");
      return;
    }

    await ctx.answerCbQuery("Noma'lum amal");
  } catch (error) {
    console.error("Callback query error:", error);
    await ctx.answerCbQuery("Xatolik yuz berdi");
  }
};

const handleShipmentStatusUpdate = async (ctx, shipmentId, newState) => {
  try {
    const response = await api.post(`${BASE_URL}/shipment-status-update`, {
      tg_id: ctx.from.id,
      shipment_id: parseInt(shipmentId),
      new_state: newState,
    });

    if (response.data.ok) {
      const updatedShipment = response.data.data;
      const statusLabels = {
        "READY_FOR_BTS": "BTSga tayyor",
        "SENT": "Yuborildi",
        "CANCELLED": "Bekor qilindi",
      };

      await ctx.answerCbQuery(`Holat yangilandi: ${statusLabels[newState]}`);

      let message = ctx.callbackQuery.message.text;
      
      message += `\n\n✅ Holat: ${statusLabels[newState]}`;
      
      if (newState === "READY_FOR_BTS" && updatedShipment.tracking_number) {
        message += `\n📦 Trek-raqam: ${updatedShipment.tracking_number}`;
      }

      let keyboard = { inline_keyboard: [] };

      if (newState === "READY_FOR_BTS") {
        keyboard = {
          inline_keyboard: [
            [
              {
                text: "🚚 Yuborildi deb belgilash",
                callback_data: `mark_sent_${shipmentId}`,
              },
            ],
          ],
        };
      } else if (newState === "SENT" || newState === "CANCELLED") {
        keyboard = { inline_keyboard: [] };
      }

      try {
        await ctx.editMessageText(message, { reply_markup: keyboard });
      } catch (editError) {
        console.error("Error editing message:", editError);
      }
    } else {
      await ctx.answerCbQuery(
        `Xatolik: ${response.data.error || "Holatni yangilab bo'lmadi"}`,
      );
    }
  } catch (error) {
    console.error("Shipment status update error:", error);
    await ctx.answerCbQuery("Xatolik yuz berdi");
  }
};

export {
  start,
  cabinet,
  help,
  info,
  text,
  orders,
  history,
  checkWorker,
  handleCallbackQuery,
};
