import { test } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET ||= "test-secret";
process.env.DATABASE_URL ||= "postgresql://x:x@127.0.0.1:1/x";
const { customerSheetPayload, customerSegment } = await import("../src/services/customerExport.service.ts");

test("Mijoz toifasi", () => {
    assert.equal(customerSegment(3, 5), "Doimiy xaridor");
    assert.equal(customerSegment(1, 1), "Xaridor");
    assert.match(customerSegment(0, 2), /^Buyurtma bergan/);
    assert.match(customerSegment(0, 0), /^Yangi/);
});

test("Mijozlar varağı: ustunlar, xarid yiğindisi, manzil yöq", () => {
    const u = {
        id: "a1b2c3d4-0000-0000-0000-000000000000", name: "Ali", lastName: "Valiyev", phone: "+998901112233", gender: "male",
        birthDate: new Date("2000-05-01T00:00:00Z"), region: "Toshkent", district: "Chilonzor", email: null,
        createdAt: new Date("2026-12-01T05:00:00Z"), availableBonus: 5000, totalEarnedBonus: 9000,
        referrer: null, _count: { referrals: 2 },
        orders: [
            { state: "PAID", total_price: 100000, createdAt: new Date("2026-12-02T05:00:00Z") },
            { state: "PAID", total_price: 50000, createdAt: new Date("2026-12-05T05:00:00Z") },
            { state: "CANCELLED", total_price: 70000, createdAt: new Date("2026-12-03T05:00:00Z") },
        ],
    };
    const p = customerSheetPayload([u as never]);
    const col = (h: string) => p.rows[0]![p.headers.indexOf(h)];
    assert.equal(p.sheet, "Mijozlar");
    assert.equal(p.rows[0]!.length, p.headers.length);
    assert.equal(col("Mijoz ID"), "a1b2c3d4");
    assert.equal(col("Toifa"), "Xaridor");
    assert.equal(col("Tölangan"), 2);
    assert.equal(col("Bekor qilingan"), 1);
    assert.equal(col("Jami xarid (söm)"), 150000);
    assert.equal(col("Oxirgi buyurtma"), "05.12.2026 10:00");
    assert.equal(col("Jinsi"), "Erkak");
    assert.ok(!p.headers.some((h) => /manzil/i.test(h)));
});
