import { test } from "node:test";
import assert from "node:assert/strict";
import { checkWebAppData, signWebAppData, telegramContactPhone, telegramUserId } from "../src/utils/telegramAuth.util.js";

const TOKEN = "123456:TEST-token-for-unit-tests";
process.env.CHANNEL_BOT_TOKEN = TOKEN;
const now = () => String(Math.floor(Date.now() / 1000));

test("to'g'ri imzoli initData — foydalanuvchi ID si", () => {
  const raw = signWebAppData({ auth_date: now(), query_id: "q1", user: JSON.stringify({ id: 777, first_name: "Ali" }) }, TOKEN);
  assert.equal(telegramUserId(raw), "777");
});

test("boshqa kalit bilan imzolangan yoki özgartirilgan initData rad etiladi", () => {
  const other = signWebAppData({ auth_date: now(), user: JSON.stringify({ id: 777 }) }, "999:other");
  assert.equal(telegramUserId(other), null);
  const good = signWebAppData({ auth_date: now(), user: JSON.stringify({ id: 777 }) }, TOKEN);
  assert.equal(telegramUserId(good.replace("777", "778")), null);
  assert.equal(telegramUserId(""), null);
  assert.equal(telegramUserId(undefined), null);
});

test("eskirgan initData rad etiladi", () => {
  const old = signWebAppData({ auth_date: String(Math.floor(Date.now() / 1000) - 2 * 86400), user: JSON.stringify({ id: 1 }) }, TOKEN);
  assert.equal(checkWebAppData(old), null);
});

test("kontakt: faqat shu foydalanuvchining raqami qabul qilinadi", () => {
  const mine = signWebAppData({ auth_date: now(), contact: JSON.stringify({ user_id: 777, phone_number: "+998 90 123 45 67" }) }, TOKEN);
  assert.equal(telegramContactPhone(mine, "777"), "998901234567");
  assert.equal(telegramContactPhone(mine, "778"), null);
});
