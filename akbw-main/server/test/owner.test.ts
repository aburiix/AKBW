import { test } from "node:test";
import assert from "node:assert/strict";
import { isTarget, origins, phoneKey, putChallenge, rpId, takeChallenge } from "../src/utils/owner.util.ts";

test("challenge bir marta ishlatiladi", () => {
    const id = putChallenge("abc", 1);
    assert.deepEqual(takeChallenge(id), { challenge: "abc", adminId: 1 });
    assert.equal(takeChallenge(id), null); // qayta — yo'q
    assert.equal(takeChallenge("yoq"), null);
    assert.equal(takeChallenge(123), null);
});

test("rpID va manzillar: bitta passkey barcha akbw.uz subdomenlarida", () => {
    delete process.env.WEBAUTHN_RP_ID;
    delete process.env.WEBAUTHN_ORIGINS;
    assert.equal(rpId(), "akbw.uz");
    for (const o of ["https://akbw.uz", "https://hamkor.akbw.uz", "https://admin.akbw.uz"]) assert.ok(origins().includes(o));
});

test("kirish manzili faqat admin / factory / site", () => {
    assert.ok(isTarget("admin") && isTarget("factory") && isTarget("site"));
    assert.ok(!isTarget("root") && !isTarget(undefined));
});

test("telefon solishtirish oxirgi 9 raqam bo'yicha", () => {
    assert.equal(phoneKey("+998 90 123-45-67"), phoneKey("901234567"));
});
