/**
 * Brendning o'zi ro'yxatdan o'tishi: forma tekshiruvi va holat xabarlari (bazasiz). `npm test`
 */
import test from "node:test";
import assert from "node:assert/strict";

const { factorySelfRegisterValidator, factoryStatusValidator } = await import("../src/validators/factory.validator.js");
const { factoryStatusMessage } = await import("../src/utils/factoryStatus.util.js");

const ok = { name: "Mening Brendim", phone: "+998 90 123 45 67", address: "Toshkent, Chilonzor", accept_terms: true, legal_type: "YATT", legal_name: "Karimova Zarina", tax_id: "123456789", accept_pd: true };

test("to'g'ri ariza o'tadi (BTS va bank shart emas)", () => {
    assert.equal(factorySelfRegisterValidator.validate(ok).error, undefined);
    assert.equal(factorySelfRegisterValidator.validate({ ...ok, address: undefined, adress: "Toshkent, Yunusobod" }).error, undefined);
});

test("manzilsiz yoki noto'g'ri telefonli ariza rad etiladi", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, address: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, phone: "abc" }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, bank_inn: "12345" }).error);
});

test("huquqiy shakl: MChJ — STIR 9 raqam va direktor majburiy", () => {
    const m = { ...ok, legal_type: "MCHJ", legal_name: "Zarina Style MChJ", tax_id: "301234567" };
    assert.ok(factorySelfRegisterValidator.validate(m).error); // direktor yo'q
    assert.equal(factorySelfRegisterValidator.validate({ ...m, director_name: "Karimov Akmal" }).error, undefined);
    assert.ok(factorySelfRegisterValidator.validate({ ...m, director_name: "Karimov Akmal", tax_id: "12345678901234" }).error);
});

test("huquqiy shakl: jismoniy shaxs — JShShIR 14 raqam, direktor olib tashlanadi", () => {
    const j = { ...ok, legal_type: "JISMONIY", legal_name: "Karimova Zarina", tax_id: "12345678901234", director_name: "X Y Z", passport: "aa 1234567", self_employed: true, accept_passport: true };
    const r = factorySelfRegisterValidator.validate(j);
    assert.equal(r.error, undefined);
    assert.equal(r.value.director_name, undefined);
    assert.equal(r.value.passport, "AA1234567");
    assert.ok(factorySelfRegisterValidator.validate({ ...j, passport: undefined }).error); // pasportsiz bo'lmaydi
    assert.ok(factorySelfRegisterValidator.validate({ ...j, self_employed: undefined }).error); // o'zini o'zi band maqomisiz bo'lmaydi
    assert.ok(factorySelfRegisterValidator.validate({ ...j, self_employed: false }).error);
    // pasportga alohida rozilik majburiy
    assert.ok(factorySelfRegisterValidator.validate({ ...j, accept_passport: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...j, accept_passport: false }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...j, passport: "A123" }).error);
    // YATT dan pasport so'ralmaydi va saqlanmaydi
    assert.equal(factorySelfRegisterValidator.validate({ ...ok, passport: "AA1234567" }).value.passport, undefined);
    assert.ok(factorySelfRegisterValidator.validate({ ...j, tax_id: "123456789" }).error);
});

test("huquqiy shakl tanlanmasa yoki noma'lum bo'lsa rad", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, legal_type: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, legal_type: "AJ" }).error);
});

test("shaxsga doir ma'lumotlarga alohida rozilik majburiy", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, accept_pd: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, accept_pd: false }).error);
});

test("hamkorlik shartlariga rozilik majburiy", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, accept_terms: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, accept_terms: false }).error);
});

test("login va parolni brend tanlamaydi (server beradi, SMS) — yuborilsa olib tashlanadi", () => {
    const r = factorySelfRegisterValidator.validate({ ...ok, login: "my_brand", password: "parol1234" });
    assert.equal(r.error, undefined);
    assert.equal(r.value.login, undefined);
    assert.equal(r.value.password, undefined);
});

test("ariza orqali holat yoki to'lov shartini o'zi belgilab bo'lmaydi", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, status: "ACTIVE" }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, payment_type: "YEAR" }).error);
});

test("admin holat validatori", () => {
    assert.equal(factoryStatusValidator.validate({ status: "ACTIVE" }).error, undefined);
    assert.equal(factoryStatusValidator.validate({ status: "REJECTED", reason: "Hujjat yetarli emas" }).error, undefined);
    assert.ok(factoryStatusValidator.validate({ status: "SUPER" }).error);
});

test("kirishdagi holat xabarlari", () => {
    assert.match(factoryStatusMessage("PENDING"), /ko'rib chiqilmoqda/);
    assert.match(factoryStatusMessage("REJECTED", "Hujjat yo'q"), /rad etildi: Hujjat yo'q/);
    assert.match(factoryStatusMessage("BLOCKED"), /bloklangan/);
});
