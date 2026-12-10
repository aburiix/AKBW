import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-secret-for-pii";
const { encryptPii, decryptPii, maskPassport, passportHash } = await import("../src/utils/pii.util.ts");

test("pasport shifrlanadi va to'g'ri ochiladi", () => {
    const enc = encryptPii("AA1234567")!;
    assert.ok(enc.startsWith("enc:v1:"));
    assert.ok(!enc.includes("AA1234567"));
    assert.equal(decryptPii(enc), "AA1234567");
    assert.notEqual(encryptPii("AA1234567"), enc); // har safar boshqa IV
});

test("buzilgan shifr ochilmaydi, eski ochiq yozuv o'zicha qaytadi", () => {
    const enc = encryptPii("AA1234567")!;
    assert.equal(decryptPii(enc.slice(0, -4) + "AAAA"), null);
    assert.equal(decryptPii("AB7654321"), "AB7654321");
    assert.equal(decryptPii(null), null);
});

test("niqob va xesh", () => {
    assert.equal(maskPassport("AA1234567"), "AA*****67");
    assert.equal(passportHash("aa1234567"), passportHash("AA1234567"));
    assert.notEqual(passportHash("AA1234567"), passportHash("AA1234568"));
});
