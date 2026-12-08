/**
 * Brendning o'zi ro'yxatdan o'tishi: forma tekshiruvi va holat xabarlari (bazasiz). `npm test`
 */
import test from "node:test";
import assert from "node:assert/strict";

const { factorySelfRegisterValidator, factoryStatusValidator } = await import("../src/validators/factory.validator.js");
const { factoryStatusMessage } = await import("../src/utils/factoryStatus.util.js");

const ok = { name: "Mening Brendim", phone: "+998 90 123 45 67", address: "Toshkent, Chilonzor", login: "my_brand", password: "parol1234" };

test("to'g'ri ariza o'tadi (BTS va bank shart emas)", () => {
    assert.equal(factorySelfRegisterValidator.validate(ok).error, undefined);
    assert.equal(factorySelfRegisterValidator.validate({ ...ok, address: undefined, adress: "Toshkent, Yunusobod" }).error, undefined);
});

test("qisqa parol, yomon login, manzilsiz ariza rad etiladi", () => {
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, password: "123" }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, login: "a b" }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, login: "x" }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, address: undefined }).error);
    assert.ok(factorySelfRegisterValidator.validate({ ...ok, bank_inn: "12345" }).error);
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
