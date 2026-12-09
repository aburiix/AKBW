import { test } from "node:test";
import assert from "node:assert/strict";
import { credentialsSms, generatePassword, loginBase, pickLogin } from "../src/utils/factoryCredentials.util.ts";

test("login brend nomidan: lotin, kichik harf, belgilarsiz", () => {
    assert.equal(loginBase("Zarina Style"), "zarinastyle");
    assert.equal(loginBase("Ğuncha & Ço'pon"), "gunchachopon");
    assert.equal(loginBase("Шахзода"), "shaxzoda");
    assert.equal(loginBase("A"), "brenda");
});

test("band login: raqam qo'shiladi", () => {
    assert.equal(pickLogin("akbw", new Set()), "akbw");
    assert.equal(pickLogin("akbw", new Set(["akbw", "akbw2"])), "akbw3");
});

test("parol: 10 belgi, harf va raqam bor, har safar boshqa", () => {
    const a = generatePassword();
    assert.equal(a.length, 10);
    assert.match(a, /[a-zA-Z]/);
    assert.match(a, /\d/);
    assert.notEqual(a, generatePassword());
});

test("SMS: login, parol va manzil bor, bitta SMS (160 belgi) ga sig'adi", () => {
    const s = credentialsSms("zarinastyle2", "aB3dE5gH7k");
    assert.ok(s.includes("zarinastyle2") && s.includes("aB3dE5gH7k") && s.includes("hamkor.akbw.uz"));
    assert.ok(s.length <= 160, `uzunlik ${s.length}`);
    assert.match(s, /^[\x20-\x7e]+$/); // faqat GSM/ASCII
});
