import { test } from "node:test";
import assert from "node:assert/strict";
import { feeFromWeighted, feeOf, makeBalance, rateAt } from "../src/utils/commission.util.ts";

const d = (s: string) => new Date(s);

test("5%: 10 × 100 000 → komissiya 50 000, brendga 950 000", () => {
    const fee = feeOf(1_000_000, 5);
    assert.equal(fee, 50_000);
    const b = makeBalance(1_000_000, fee, 5, 0);
    assert.equal(b.net, 950_000);
    assert.equal(b.debt, 950_000);
});

test("balans: to'langan summa sof ulushdan ayiriladi", () => {
    assert.equal(makeBalance(1_000_000, 50_000, 5, 300_000).debt, 650_000);
});

test("so'mgacha yaxlitlanadi", () => {
    assert.equal(feeOf(99_999, 5), 5_000);
    assert.equal(feeFromWeighted(99_999 * 5), 5_000);
});

test("stavka o'zgarsa: eski mahsulot eski stavkada, yangisi yangi stavkada (5.8–5.9)", () => {
    const rates = [
        { percent: 5, effective_from: d("1970-01-01") },
        { percent: 7, effective_from: d("2027-03-01") },
    ];
    assert.equal(rateAt(rates, d("2026-12-20"), 7), 5); // o'zgarishdan oldin qo'shilgan
    assert.equal(rateAt(rates, d("2027-03-01"), 7), 7); // o'zgarish kuni qo'shilgan
    assert.equal(rateAt(rates, d("2027-05-10"), 7), 7);
});

test("bir brendda ikki xil stavka: komissiya har mahsulot bo'yicha yig'iladi", () => {
    // eski mahsulot 600 000 (5%) + yangi mahsulot 400 000 (7%) = 30 000 + 28 000
    const weighted = 600_000 * 5 + 400_000 * 7;
    assert.equal(feeFromWeighted(weighted), 58_000);
    assert.equal(makeBalance(1_000_000, 58_000, 7, 0).debt, 942_000);
});

test("tarix bo'sh → joriy stavka; noto'g'ri qiymat → 5%", () => {
    assert.equal(rateAt([], d("2026-12-09"), 6), 6);
    assert.equal(rateAt([], d("2026-12-09"), Number.NaN), 5);
    assert.equal(makeBalance(0, 0, -1, 0).commission_percent, 5);
});

test("stavkadan oldin qo'shilgan mahsulot (tarix keyin boshlangan) → eng birinchi stavka", () => {
    assert.equal(rateAt([{ percent: 4, effective_from: d("2027-01-01") }], d("2026-06-01"), 9), 4);
});
