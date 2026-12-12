/**
 * Admin xodimlari: Direktor / Menejer / Ishchi ruxsatlari va login yasaliş. `npm test`
 */
import test from "node:test";
import assert from "node:assert/strict";

const { checkStaffAccess, cleanPermissions, clipToCaps, effectivePermissions, grantCaps, loginBase, LEVEL_PRESETS } = await import(
    "../src/utils/staffAccess.js"
);

const owner = { is_owner: true, level: "WORKER", permissions: [] };
const director = { is_owner: false, level: "DIRECTOR", permissions: [] };
const worker = { is_owner: false, level: "WORKER", permissions: LEVEL_PRESETS.WORKER };
const viewer = { is_owner: false, level: "MANAGER", permissions: ["orders.view"] };

test("ega va Direktor hamma bölimga kiradi", () => {
    for (const a of [owner, director]) {
        assert.equal(checkStaffAccess(a, "/api/order", "/all", "GET"), null);
        assert.equal(checkStaffAccess(a, "/api/factory", "/5/payouts", "POST"), null);
        assert.equal(checkStaffAccess(a, "/api/unknown", "/x", "DELETE"), null);
    }
});

test("xodimlar bölimi: Direktor, ega va staff.edit berilgan Menejer", () => {
    assert.equal(checkStaffAccess(director, "/api/admin", "/", "POST"), null);
    const mgr = { is_owner: false, level: "MANAGER", permissions: ["orders.edit", "staff.edit"] };
    assert.equal(checkStaffAccess(mgr, "/api/admin", "/", "POST"), null);
    assert.ok(checkStaffAccess({ ...mgr, permissions: ["orders.edit"] }, "/api/admin", "/", "POST"));
    // Ishçiga staff berilsa ham ishlamaydi
    assert.ok(checkStaffAccess({ is_owner: false, level: "WORKER", permissions: ["staff.edit"] }, "/api/admin", "/", "GET"));
    assert.ok(checkStaffAccess(worker, "/api/admin", "/", "GET"));
    assert.ok(checkStaffAccess(worker, "/api/admin", "/3", "DELETE"));
    // öz profili — hamma uçun
    assert.equal(checkStaffAccess(worker, "/api/admin", "/me", "GET"), null);
});

test("Ishchi: buyurtma holatini özgartiradi, tölov va brend tölovini köra olmaydi", () => {
    assert.equal(checkStaffAccess(worker, "/api/order", "/12/status", "PATCH"), null);
    assert.equal(checkStaffAccess(worker, "/api/product", "/", "GET"), null);
    assert.ok(checkStaffAccess(worker, "/api/product", "/", "POST"));
    assert.ok(checkStaffAccess(worker, "/api/transactions", "/", "GET"));
    assert.ok(checkStaffAccess(worker, "/api/factory", "/payouts/summary", "GET"));
    assert.ok(checkStaffAccess(worker, "/api/factory", "/7/payouts", "POST"));
    assert.ok(checkStaffAccess(worker, "/api/assistant", "/admin/settings", "PUT"));
});

test("faqat köriş huquqi: GET mumkin, özgartiriş yöq", () => {
    assert.equal(checkStaffAccess(viewer, "/api/order", "/all", "GET"), null);
    assert.ok(checkStaffAccess(viewer, "/api/order", "/1/status", "PATCH"));
});

test("xaritada yöq yöl Menejer/Ishchi uçun yopiq; ega yöllari handlerga qoldiriladi", () => {
    assert.ok(checkStaffAccess(worker, "/api/new-thing", "/", "GET"));
    assert.equal(checkStaffAccess(worker, "/api/owner", "/passkeys", "GET"), null);
});

test("brend ishchilari va brendlar alohida bölim", () => {
    const m = { is_owner: false, level: "MANAGER", permissions: ["factories.edit"] };
    assert.equal(checkStaffAccess(m, "/api/factory", "/9/status", "PATCH"), null);
    assert.ok(checkStaffAccess(m, "/api/factory/workers", "/all", "GET"));
    assert.ok(checkStaffAccess(m, "/api/factory", "/9/payouts", "GET"));
});

test("cleanPermissions: notanish va takror ruxsatlar tashlanadi", () => {
    assert.deepEqual(cleanPermissions(["orders.edit", "orders.edit", "staff.edit", "x", 5, "orders.delete"], "WORKER"), ["orders.edit"]);
    assert.deepEqual(cleanPermissions(null), []);
});

test("loginBase: lotin, kirill va yangi alifbo", () => {
    assert.equal(loginBase("Aziz", "Karimov"), "aziz.karimov");
    assert.equal(loginBase("Шахзод", "Ўринов"), "shaxzod.orinov");
    assert.equal(loginBase("Şohruh", "Çorşanbiyev"), "shohruh.chorshanbiyev");
    assert.equal(loginBase("  ", "!!"), "xodim");
});

test("Menejer bera oladigan huquqlar — faqat özida borlari, staff'siz", () => {
    const mgr = { is_owner: false, level: "MANAGER", permissions: ["orders.edit", "products.view", "staff.edit"] };
    const caps = grantCaps(mgr);
    assert.deepEqual([...caps].sort(), [["orders", "edit"], ["products", "view"]]);
    // products.edit söralsa — view'ga tushadi; payments — tashlanadi
    assert.deepEqual(clipToCaps(["orders.edit", "products.edit", "payments.view"], caps).sort(), ["orders.edit", "products.view"]);
});

test("Ishçining amaldagi huquqi Menejer huquqi bilan çeklanadi (Menejerdan olinsa — Ishçidan ham)", () => {
    const createdBy = { is_owner: false, level: "MANAGER", permissions: ["orders.view"] };
    const w = { is_owner: false, level: "WORKER", permissions: ["orders.edit", "support.edit"], createdBy };
    assert.deepEqual(effectivePermissions(w), ["orders.view"]);
    assert.equal(checkStaffAccess(w, "/api/order", "/all", "GET"), null);
    assert.ok(checkStaffAccess(w, "/api/order", "/1/status", "PATCH"));
    assert.ok(checkStaffAccess(w, "/api/chat", "/admin/help-chats", "GET"));
    // Direktor qöşgan bölsa — çeklov yöq
    assert.deepEqual(effectivePermissions({ ...w, createdBy: director }).sort(), ["orders.edit", "support.edit"]);
});

test("cleanPermissions: staff faqat Menejerga, edit view'dan ustun", () => {
    assert.deepEqual(cleanPermissions(["staff.edit", "orders.view", "orders.edit"], "WORKER"), ["orders.edit"]);
    assert.deepEqual(cleanPermissions(["staff.edit"], "MANAGER"), ["staff.edit"]);
});
