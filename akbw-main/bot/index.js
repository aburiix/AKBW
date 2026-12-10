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

// Chat pastidagi doimiy «Kabinet» tugmasi: HST kabineti Telegram ichida (Mini App) ochiladi
bot.telegram
  .setChatMenuButton({ menuButton: { type: "web_app", text: "Kabinet", web_app: { url: CABINET_URL } } })
  .catch((e) => console.error("Menyu tugmasi qöyilmadi:", e?.message || e));
bot.telegram
  .setMyCommands([
    { command: "start", description: "Boşlaş" },
    { command: "kabinet", description: "HST kabinetini oçiş" },
    { command: "help", description: "Yordam" },
  ])
  .catch(() => {});

bot.catch((err, ctx) => console.error(`[xato] ${ctx?.updateType}:`, err?.message || err));

bot.launch();
