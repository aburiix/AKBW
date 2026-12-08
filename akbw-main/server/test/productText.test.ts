/**
 * Mahsulot matni: mijozga ¥ manba narxi, yetkazib beruvchi havolasi va xitoycha matn chiqmasin. `npm test`
 */
import test from "node:test";
import assert from "node:assert/strict";

const { hasCjk, stripSourcePrice, toPublicProduct } = await import("../src/utils/productText.util.js");

test("stripSourcePrice: kengaytma qo'shgan narx qatori olib tashlanadi", () => {
    const d = "Narx oralig'i: ¥41.98-49.98\nMato: paxta\nMavsum: qiş";
    assert.equal(stripSourcePrice(d), "Mato: paxta\nMavsum: qiş");
});

test("stripSourcePrice: bitta qatordagi xom 1688 matni (¥ va 价格)", () => {
    const d = "Narx oralig'i: ¥41.98-49.98 款式: 休闲款";
    assert.ok(!/¥|41\.98/.test(stripSourcePrice(d)));
    assert.ok(!/¥|30/.test(stripSourcePrice("价格: ¥30")));
    assert.ok(!/¥|元|CNY/.test(stripSourcePrice("Mato yaxshi ￥12.5, 20元, CNY 15-20 ok")));
});

test("stripSourcePrice: oddiy tavsif o'zgarmaydi", () => {
    const d = "Yumşoq paxta, 2026 kuz-qiş mavsumi uçun. 90% paxta.";
    assert.equal(stripSourcePrice(d), d);
    assert.equal(stripSourcePrice(null), "");
});

test("hasCjk", () => {
    assert.equal(hasCjk("燕麦色羊绒微喇裤"), true);
    assert.equal(hasCjk("Kardigan, qora"), false);
    assert.equal(hasCjk("Кардиган"), false);
    assert.equal(hasCjk(undefined), false);
});

test("toPublicProduct: maxfiy maydonlar olib tashlanadi, tavsif tozalanadi", () => {
    const p = toPublicProduct({
        id: 1, price: 173000, name: "Şim",
        actual_product_link: "https://detail.1688.com/offer/1.html",
        source_price: 41.98, source_currency: "CNY",
        description: "Narx oralig'i: ¥41.98-49.98\nMato: paxta",
    });
    assert.equal("actual_product_link" in p, false);
    assert.equal("source_price" in p, false);
    assert.equal("source_currency" in p, false);
    assert.equal(p.description, "Mato: paxta");
    assert.equal(p.price, 173000);
});
