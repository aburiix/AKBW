import { test } from "node:test";
import assert from "node:assert/strict";
import { checkOrder, planStockUpdate, validateStockInput, type StockRow } from "../src/utils/stock.util.ts";

const row = (sizeId: number | null, colorId: number | null, quantity: number, sold = 0): StockRow => ({ productId: 1, sizeId, colorId, quantity, sold });
const name = () => "Futbolka";

test("sotilgani ayiriladi: 10 kiritildi, 3 sotildi → 7 ta bor, 8 ta so'rasa rad", () => {
    const m = new Map([[1, [row(1, 1, 10, 3)]]]);
    assert.deepEqual(checkOrder([{ productId: 1, sizeId: 1, colorId: 1, quantity: 7 }], m, name), []);
    assert.deepEqual(checkOrder([{ productId: 1, sizeId: 1, colorId: 1, quantity: 8 }], m, name), ["«Futbolka»: faqat 7 dona qolgan"]);
});

test("tugagan variant: boshqa o'lcham bor bo'lsa ham shu o'lcham tugagan", () => {
    const m = new Map([[1, [row(1, null, 5, 5), row(2, null, 4)]]]);
    assert.deepEqual(checkOrder([{ productId: 1, sizeId: 1, quantity: 1 }], m, name), ["«Futbolka» tugagan"]);
    assert.deepEqual(checkOrder([{ productId: 1, sizeId: 2, quantity: 1 }], m, name), []);
});

test("bir variant ikki qatorda — yig'indisi tekshiriladi", () => {
    const m = new Map([[1, [row(1, null, 3)]]]);
    assert.equal(checkOrder([{ productId: 1, sizeId: 1, quantity: 2 }, { productId: 1, sizeId: 1, quantity: 2 }], m, name).length, 1);
});

test("o'lcham tanlanmasa rad; qoldiq kuzatilmaydigan mahsulot — cheklovsiz", () => {
    const m = new Map([[1, [row(1, null, 3)]]]);
    assert.deepEqual(checkOrder([{ productId: 1, quantity: 1 }], m, name), ["«Futbolka»: ölçamni tanlang"]);
    assert.deepEqual(checkOrder([{ productId: 2, quantity: 99 }], m, name), []);
});

test("qoldiq tahriri: o'zgarmagan variant tegilmaydi, o'zgargani yangilanadi, olib tashlangani o'chadi", () => {
    const cur = [row(1, null, 10, 3), row(2, null, 5), row(3, null, 2)];
    // sotuvchi ko'rgan: S=7, M=5; M ni 8 ga o'zgartirdi, L ni olib tashladi
    const plan = planStockUpdate(cur, [{ sizeId: 1, colorId: null, quantity: 7 }, { sizeId: 2, colorId: null, quantity: 8 }]);
    assert.deepEqual(plan.upsert, [{ sizeId: 2, colorId: null, quantity: 8 }]);
    assert.deepEqual(plan.remove, [{ sizeId: 3, colorId: null }]);
});

test("qoldiq kiritish tekshiruvi: o'lcham × rang mosligi", () => {
    assert.equal(validateStockInput([{ sizeId: 1, colorId: 5, quantity: 3 }], [1, 2], [5]), null);
    assert.ok(validateStockInput([], [1], []));
    assert.ok(validateStockInput([{ sizeId: 9, colorId: null, quantity: 3 }], [1], []));
    assert.ok(validateStockInput([{ sizeId: 1, colorId: null, quantity: -1 }], [1], []));
    assert.ok(validateStockInput([{ sizeId: 1, colorId: null, quantity: 1 }, { sizeId: 1, colorId: null, quantity: 2 }], [1], []));
    assert.equal(validateStockInput([{ sizeId: null, colorId: null, quantity: 4 }], [], []), null);
});

test("band: oxirgi dona boşqa mijozning to'lovida band — ikkinçisiga «tugagan»", () => {
    const rows = new Map<number, StockRow[]>([[1, [{ productId: 1, sizeId: null, colorId: null, quantity: 1, sold: 0, reserved: 1 }]]]);
    assert.deepEqual(checkOrder([{ productId: 1, quantity: 1 }], rows, () => "Futbolka"), ["«Futbolka» tugagan"]);
    // band yöq (to'lov bekor / 15 daqiqa ötdi) — yana sotiladi
    rows.get(1)![0].reserved = 0;
    assert.deepEqual(checkOrder([{ productId: 1, quantity: 1 }], rows, () => "Futbolka"), []);
    // 3 ta: 1 sotilgan, 1 band → 1 ta qolgan
    const r3 = new Map<number, StockRow[]>([[1, [{ productId: 1, sizeId: null, colorId: null, quantity: 3, sold: 1, reserved: 1 }]]]);
    assert.deepEqual(checkOrder([{ productId: 1, quantity: 2 }], r3, () => "Şim"), ["«Şim»: faqat 1 dona qolgan"]);
});
