import { test } from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_THRESHOLDS,
    effectiveThresholds,
    productThresholds,
    tierFilter,
    tierOf,
    validateTiers,
    type CategoryTierRow,
} from "../src/utils/priceTier.util.ts";

const row = (id: number, parentId: number | null, mid: number | null, premium: number | null): CategoryTierRow => ({
    id,
    parentId,
    tier_mid_from: mid,
    tier_premium_from: premium,
});
// 1 Ayollar (250k/900k) → 10 Futbolka (120k/400k), 11 Şimlar (merosxo'r); 4 Poyabzal (yo'q) → 40 Krossovka (yo'q)
const cats = new Map([row(1, null, 250_000, 900_000), row(10, 1, 120_000, 400_000), row(11, 1, null, null), row(4, null, null, null), row(40, 4, null, null)].map((r) => [r.id, r]));

test("chegaralarda: pastki chegara o'rta toifaga, yuqorisi premiumga kiradi", () => {
    const t = { mid: 100_000, premium: 500_000 };
    assert.equal(tierOf(99_999, t), "BUDGET");
    assert.equal(tierOf(100_000, t), "MID");
    assert.equal(tierOf(499_999, t), "MID");
    assert.equal(tierOf(500_000, t), "PREMIUM");
});

test("kategoriyaning o'z chegarasi, bo'lmasa ota bo'limniki, bo'lmasa standart", () => {
    assert.deepEqual(effectiveThresholds(10, cats), { mid: 120_000, premium: 400_000, own: true });
    assert.deepEqual(effectiveThresholds(11, cats), { mid: 250_000, premium: 900_000, own: true });
    assert.deepEqual(effectiveThresholds(40, cats), { ...DEFAULT_THRESHOLDS, own: false });
});

test("bir xil narx turli kategoriyada turli toifa: 300 ming futbolka — premium emas, şim — o'rta", () => {
    assert.equal(tierOf(450_000, productThresholds([10], cats)), "PREMIUM");
    assert.equal(tierOf(450_000, productThresholds([11], cats)), "MID");
});

test("bir nechta kategoriya: id bo'yicha birinchisi (chegarasi borlardan)", () => {
    assert.deepEqual(productThresholds([40, 11], cats), { mid: 250_000, premium: 900_000 });
    assert.deepEqual(productThresholds([40], cats), DEFAULT_THRESHOLDS);
    assert.deepEqual(productThresholds([], cats), DEFAULT_THRESHOLDS);
});

test("tekshiruv: o'rta premiumdan kichik bo'lsin (meros bilan ham)", () => {
    const name = (id: number) => `K${id}`;
    assert.equal(validateTiers([...cats.values()], name), null);
    assert.match(validateTiers([row(1, null, 500_000, 400_000)], name)!, /K1/);
    // o'zida faqat mid, premium otadan: 950k ≥ 900k → xato
    assert.match(validateTiers([row(1, null, 250_000, 900_000), row(2, 1, 950_000, null)], name)!, /K2/);
    assert.match(validateTiers([row(1, null, 500, 900_000)], name)!, /1 000/);
});

test("filtr qiymatlari", () => {
    assert.deepEqual(tierFilter("premium,budget,x"), ["BUDGET", "PREMIUM"]);
    assert.equal(tierFilter(""), null);
});
