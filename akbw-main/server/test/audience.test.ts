import { test } from "node:test";
import assert from "node:assert/strict";
import { ageFilter, ageGroupOf, ageYears, genderFilter, inferAudience } from "../src/utils/audience.util.ts";

test("ayollar bo'limi → FEMALE, kattalar", () => {
    assert.deepEqual(inferAudience([{ name: "Köylaklar", parentName: "Ayollar" }]), { gender: "FEMALE", age_groups: ["ADULT"] });
});

test("erkaklar bo'limi → MALE, kattalar", () => {
    assert.deepEqual(inferAudience([{ name: "Şimlar", parentName: "Erkaklar" }]), { gender: "MALE", age_groups: ["ADULT"] });
});

test("bolalar: qizlar / o'g'il bolalar / chaqaloqlar", () => {
    assert.deepEqual(inferAudience([{ name: "Qizlar", parentName: "Bolalar" }]), { gender: "FEMALE", age_groups: ["TODDLER", "KID"] });
    assert.deepEqual(inferAudience([{ name: "Öğil bolalar", parentName: "Bolalar" }]), { gender: "MALE", age_groups: ["TODDLER", "KID"] });
    assert.deepEqual(inferAudience([{ name: "Çaqaloqlar", parentName: "Bolalar" }]), { gender: "UNISEX", age_groups: ["BABY"] });
    // yangi: Bolalar → kiyim turi
    assert.deepEqual(inferAudience([{ name: "Köylaklar", parentName: "Bolalar" }]), { gender: "UNISEX", age_groups: ["TODDLER", "KID"] });
    assert.deepEqual(inferAudience([{ name: "Bodi va kombinezonlar", parentName: "Bolalar" }]), { gender: "UNISEX", age_groups: ["BABY"] });
    assert.deepEqual(inferAudience([{ name: "Köylaklar", parentName: "Ayollar" }]), { gender: "FEMALE", age_groups: ["ADULT"] });
});

test("ikkala bo'limda → UNISEX; aniqlab bo'lmasa → null", () => {
    assert.equal(inferAudience([{ name: "Hudi", parentName: "Ayollar" }, { name: "Hudi", parentName: "Erkaklar" }]).gender, "UNISEX");
    assert.deepEqual(inferAudience([{ name: "Krossovkalar", parentName: "Poyabzal" }]), { gender: null, age_groups: [] });
    assert.deepEqual(inferAudience([]), { gender: null, age_groups: [] });
});

test("yosh guruhi chegaralari", () => {
    assert.equal(ageGroupOf(0), "BABY");
    assert.equal(ageGroupOf(1), "BABY");
    assert.equal(ageGroupOf(2), "TODDLER");
    assert.equal(ageGroupOf(6), "TODDLER");
    assert.equal(ageGroupOf(7), "KID");
    assert.equal(ageGroupOf(12), "TEEN");
    assert.equal(ageGroupOf(17), "TEEN");
    assert.equal(ageGroupOf(18), "ADULT");
    assert.equal(ageGroupOf(95), "ADULT");
});

test("tug'ilgan kundan yosh: tug'ilgan kun hali kelmagan bo'lsa bir yil kam", () => {
    const now = new Date(2026, 11, 10);
    assert.equal(ageYears(new Date(2020, 11, 10), now), 6);
    assert.equal(ageYears(new Date(2020, 11, 11), now), 5);
});

test("filtrlar: ayol tanlansa uniseks ham; noto'g'ri qiymat tashlanadi", () => {
    assert.deepEqual(genderFilter("female"), ["FEMALE", "UNISEX"]);
    assert.deepEqual(genderFilter("UNISEX"), ["UNISEX"]);
    assert.equal(genderFilter("xyz"), null);
    assert.equal(genderFilter(undefined), null);
    assert.deepEqual(ageFilter("teen,kid,foo"), ["KID", "TEEN"]);
    assert.equal(ageFilter(""), null);
});
