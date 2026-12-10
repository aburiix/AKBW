import {
    Markup
} from "telegraf";

const botMenu = Markup.keyboard([
    ["Bugungi buyurtmalar", "Hisobotlar"],
]).resize();

// HST kabineti (hamkor.akbw.uz) — Telegram ichida ilova (Mini App) sifatida ochiladi
const CABINET_URL = (process.env.HST_WEBAPP_URL || "https://hamkor.akbw.uz/uz").replace(/\/$/, "");

const cabinetButton = Markup.inlineKeyboard([
    [Markup.button.webApp("📊 Kabinetni oçiş", CABINET_URL)],
]);

export {
    botMenu,
    cabinetButton,
    CABINET_URL
};
