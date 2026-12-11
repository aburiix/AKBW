import net from "node:net";
import dotenv from "dotenv";
import {
  message
} from "telegraf/filters";
import {
  help,
  info,
  orders,
  start,
  cabinet,
  text,
  history,
  checkWorker,
  handleCallbackQuery,
} from "./fsn.js";
import {
  Telegraf
} from "telegraf";
import { CABINET_URL } from "./buttons.js";

dotenv.config();

// Telegramga ulanishda IPv4/IPv6 tanlashga 250 ms kam — sekin tarmoqda «ETIMEDOUT» bo'ladi
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Telegram so'rovini qayta urinish bilan bajaradi (server ba'zan bir lahza ulana olmaydi) */
async function withRetry(name, fn, tries = 5) {
  for (let i = 1; i <= tries; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === tries) throw e;
      console.error(`${name}: ulanmadi (${i}/${tries}), qayta urinamiz…`, e?.code || e?.message || e);
      await sleep(Math.min(2000 * i, 10000));
    }
  }
}

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

bot.use(checkWorker);

bot.hears("Bugungi buyurtmalar", orders);
bot.hears("Hisobotlar", history);

bot.command("start", start);

bot.command("kabinet", cabinet);

bot.command("help", help);

bot.command("info", info);

bot.on(message("text"), text);
bot.on("callback_query", handleCallbackQuery);

bot.catch((err, ctx) => console.error(`[xato] ${ctx?.updateType}:`, err?.message || err));

// Chat pastidagi doimiy «Kabinet» tugmasi (Mini App) va buyruqlar ro'yxati
function setupMenu() {
  withRetry("Menyu tugmasi", () =>
    bot.telegram.setChatMenuButton({ menuButton: { type: "web_app", text: "Kabinet", web_app: { url: CABINET_URL } } }),
  ).catch((e) => console.error("Menyu tugmasi qöyilmadi:", e?.message || e));
  withRetry("Buyruqlar", () =>
    bot.telegram.setMyCommands([
      { command: "start", description: "Boşlaş" },
      { command: "kabinet", description: "Hamkor kabinetini oçiş" },
      { command: "help", description: "Yordam" },
    ]),
  ).catch(() => {});
}

// Ishga tushiş: Telegramga birinçi urinişda ulana olmasa, yiqilmasdan qayta urinadi
(async () => {
  for (let i = 1; ; i++) {
    try {
      await bot.telegram.getMe();
      break;
    } catch (e) {
      console.error(`Telegramga ulanmadi (${i}-uriniş), qayta urinamiz…`, e?.code || e?.message || e);
      await sleep(Math.min(2000 * i, 15000));
    }
  }
  setupMenu();
  // launch() ham Telegramga qayta ulanadi — o'xşamasa yiqilmasdan qayta urinadi
  for (let i = 1; ; i++) {
    console.log("Bot ishga tuşmoqda…");
    try {
      await bot.launch(); // polling töxtaguniça kutadi
      break; // bot.stop() — çiqiş
    } catch (e) {
      if (i >= 10) {
        console.error("Bot ishga tuşmadi, Docker qayta ishga tuşiradi:", e?.message || e);
        process.exit(1);
      }
      console.error(`Bot ishga tuşmadi (${i}/10), qayta urinamiz…`, e?.code || e?.message || e);
      await sleep(Math.min(3000 * i, 20000));
    }
  }
})();

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
