import { test } from "node:test";
import assert from "node:assert/strict";
import {
    fitSize,
    heightSize,
    memberAge,
    memberAgeGroup,
    memberAgeMonths,
    memberParams,
    memberSizeIds,
    productFitsMember,
} from "../src/utils/family.util.ts";

const NOW = new Date(2026, 11, 11); // 2026-12-11
const sizes = [
    { id: 1, name: "S" },
    { id: 2, name: "M" },
    { id: 3, name: "L" },
    { id: 10, name: "122 sm" },
    { id: 11, name: "128 sm" },
    { id: 12, name: "134 sm" },
    { id: 20, name: "31" },
    { id: 21, name: "42" },
];

test("yosh: tug'ilgan oy hali kelmagan bo'lsa bir yil kam", () => {
    assert.equal(memberAge({ gender: "MALE", birth_year: 2019, birth_month: 3 }, NOW), 7);
    assert.equal(memberAge({ gender: "MALE", birth_year: 2019, birth_month: 12 }, NOW), 7);
    assert.equal(memberAge({ gender: "MALE", birth_year: 2020, birth_month: 12 }, NOW), 6);
    assert.equal(memberAge({ gender: "MALE" }, NOW), null);
    assert.equal(memberAgeMonths({ gender: "FEMALE", birth_year: 2026, birth_month: 4 }, NOW), 8);
});

test("yosh guruhi: chaqaloq / bola / kattalar; noma'lum — kattalar", () => {
    assert.equal(memberAgeGroup({ gender: "FEMALE", birth_year: 2025, birth_month: 6 }, NOW), "BABY");
    assert.equal(memberAgeGroup({ gender: "MALE", birth_year: 2019, birth_month: 3 }, NOW), "KID");
    assert.equal(memberAgeGroup({ gender: "MALE", birth_year: 2010 }, NOW), "TEEN");
    assert.equal(memberAgeGroup({ gender: "FEMALE", birth_year: 1994 }, NOW), "ADULT");
    assert.equal(memberAgeGroup({ gender: "FEMALE" }, NOW), "ADULT");
});

test("bo'y bo'yicha o'lcham: aniq, kattarog'i (erkin), eng kattasi", () => {
    assert.deepEqual(heightSize(128, sizes), { size: { id: 11, name: "128 sm" }, roomy: false });
    assert.deepEqual(heightSize(131, sizes), { size: { id: 12, name: "134 sm" }, roomy: false });
    assert.deepEqual(heightSize(124, sizes), { size: { id: 11, name: "128 sm" }, roomy: true });
    assert.deepEqual(heightSize(150, sizes), { size: { id: 12, name: "134 sm" }, roomy: false });
    assert.equal(heightSize(128, [{ id: 1, name: "S" }]), null);
});

test("a'zo o'lchamlari: bola — bo'y + poyabzal; katta — harf + poyabzal (bo'y emas)", () => {
    const ali = { gender: "MALE", birth_year: 2019, birth_month: 3, height_cm: 128, shoe_size: "31" };
    assert.deepEqual(memberSizeIds(ali, sizes, NOW).sort((a, b) => a - b), [11, 20]);
    const jasur = { gender: "MALE", birth_year: 1990, height_cm: 180, clothing_size: "l", shoe_size: "42" };
    assert.deepEqual(memberSizeIds(jasur, sizes, NOW).sort((a, b) => a - b), [3, 21]);
});

test("filtr parametrlari", () => {
    const ali = { gender: "MALE", birth_year: 2019, birth_month: 3, height_cm: 128 };
    assert.deepEqual(memberParams(ali, sizes, NOW), { gender: "MALE", age_group: "KID", size_id: "11" });
    assert.deepEqual(memberParams({ gender: "FEMALE", birth_year: 1994 }, [], NOW), { gender: "FEMALE", age_group: "ADULT" });
});

test("mahsulot a'zoga mosmi", () => {
    const ali = { gender: "MALE", birth_year: 2019, birth_month: 3 };
    assert.equal(productFitsMember({ gender: "MALE", age_groups: ["KID", "TEEN"] }, ali, NOW), true);
    assert.equal(productFitsMember({ gender: "UNISEX", age_groups: ["KID"] }, ali, NOW), true);
    assert.equal(productFitsMember({ gender: "FEMALE", age_groups: ["KID"] }, ali, NOW), false);
    assert.equal(productFitsMember({ gender: "MALE", age_groups: ["ADULT"] }, ali, NOW), false);
    assert.equal(productFitsMember({ gender: null, age_groups: [] }, ali, NOW), true);
});

test("mahsulotdagi mos o'lcham", () => {
    const ali = { gender: "MALE", birth_year: 2019, birth_month: 3, height_cm: 128 };
    assert.equal(fitSize(sizes.slice(3, 6), ali, NOW)?.size.name, "128 sm");
    const dilnoza = { gender: "FEMALE", birth_year: 1994, clothing_size: "M", height_cm: 165 };
    assert.equal(fitSize(sizes.slice(0, 3), dilnoza, NOW)?.size.name, "M");
    assert.equal(fitSize([{ id: 99, name: "XL" }], dilnoza, NOW), null);
});
