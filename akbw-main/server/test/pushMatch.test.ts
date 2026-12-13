import { test } from "node:test";
import assert from "node:assert/strict";
import { isStrongMatch } from "../src/services/push.service.js";

const now = new Date(2026, 11, 13);
const mom = { gender: "FEMALE", birth_year: 1992, birth_month: 5 };
const boy8 = { gender: "MALE", birth_year: 2018, birth_month: 3 };

test("oila a'zosiga jinsi va yoshi mos mahsulot — xabar ketadi", () => {
  assert.equal(isStrongMatch({ gender: "MALE", age_groups: ["KID"], price_tier: null }, [mom, boy8], [], now), true);
  assert.equal(isStrongMatch({ gender: "FEMALE", age_groups: ["ADULT"], price_tier: "MID" }, [mom], ["MID"], now), true);
  assert.equal(isStrongMatch({ gender: "UNISEX", age_groups: ["KID"], price_tier: null }, [boy8], [], now), true);
});

test("mos kelmasa yoki ma'lumot yetarli bo'lmasa — xabar ketmaydi", () => {
  assert.equal(isStrongMatch({ gender: "FEMALE", age_groups: ["KID"], price_tier: null }, [mom, boy8], [], now), false);
  assert.equal(isStrongMatch({ gender: "MALE", age_groups: ["ADULT"], price_tier: null }, [mom, boy8], [], now), false);
  assert.equal(isStrongMatch({ gender: "FEMALE", age_groups: ["ADULT"], price_tier: "PREMIUM" }, [mom], ["BUDGET"], now), false);
  assert.equal(isStrongMatch({ gender: "FEMALE", age_groups: [], price_tier: null }, [mom], [], now), false);
  assert.equal(isStrongMatch({ gender: "FEMALE", age_groups: ["ADULT"], price_tier: null }, [], [], now), false);
});
