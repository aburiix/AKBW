import { test } from "node:test";
import assert from "node:assert/strict";

const { cleanHomeIntro, LIMITS } = await import("../src/services/siteContent.service.js");
const { checkStaffAccess } = await import("../src/utils/staffAccess.js");

test("cleanHomeIntro: 3 til, notanish maydonlar tashlanadi, uzunlik çeklanadi", () => {
  const out = cleanHomeIntro({
    uz: { kicker: "  AKBW   haqida ", title: "x".repeat(200), text: "Matn", points: ["a", "b"], evil: "<script>" },
    de: { title: "nein" },
  });
  assert.deepEqual(Object.keys(out), ["image", "uz", "ru", "en"]);
  assert.equal(out.uz.kicker, "AKBW haqida");
  assert.equal(out.uz.title.length, LIMITS.title);
  assert.deepEqual(out.uz.points, ["a", "b", ""]);
  assert.equal((out.uz as any).evil, undefined);
  assert.deepEqual(out.ru, { kicker: "", title: "", text: "", points: ["", "", ""] });
});

test("cleanHomeIntro: buzuq kirish — bo'sh qiymatlar", () => {
  assert.equal(cleanHomeIntro(null).en.title, "");
  assert.equal(cleanHomeIntro({ uz: { points: "x", title: 5 } }).uz.title, "");
});

test("sayt matnlari: Menejer/Ishçi faqat 'content' ruxsati bilan", () => {
  const w = { is_owner: false, level: "WORKER", permissions: ["orders.edit"] };
  assert.ok(checkStaffAccess(w, "/api/site-content", "/admin/home-intro", "PUT"));
  assert.equal(checkStaffAccess({ ...w, permissions: ["content.view"] }, "/api/site-content", "/admin/home-intro", "GET"), null);
  assert.ok(checkStaffAccess({ ...w, permissions: ["content.view"] }, "/api/site-content", "/admin/home-intro", "PUT"));
  assert.equal(checkStaffAccess({ is_owner: false, level: "DIRECTOR" }, "/api/site-content", "/admin/home-intro", "PUT"), null);
});

const { encodePng, decodePng, prepareCutoutPng, borderTransparency, PngError } = await import("../src/utils/pngAlpha.js");

/** w×h RGBA rasm: ichkarida [bx0..bx1]×[by0..by1] qizil to'rtburçak, qolgani fon (alpha) */
function makeImg(w: number, h: number, box: number[], bgAlpha: number) {
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const inside = x >= box[0]! && x <= box[2]! && y >= box[1]! && y <= box[3]!;
      rgba[o] = inside ? 200 : 255;
      rgba[o + 3] = inside ? 255 : bgAlpha;
    }
  return encodePng(w, h, rgba);
}

test("PNG: encode → decode bir xil", () => {
  const png = makeImg(10, 8, [2, 2, 5, 5], 0);
  const d = decodePng(png);
  assert.equal(d.width, 10);
  assert.equal(d.rgba[(3 * 10 + 3) * 4 + 3], 255);
  assert.equal(d.rgba[3], 0);
  assert.ok(borderTransparency(d) > 0.99);
});

test("fonsiz PNG: şaffof çetlar qirqilib, standart kadrga joylanadi", async () => {
  // 200×500 figura → 2:3 kadr, figura balandligi 85,2%
  const out = prepareCutoutPng(makeImg(400, 600, [100, 50, 299, 549], 0));
  assert.equal(out.height, Math.ceil(500 / 0.852));
  assert.equal(out.width, Math.ceil(out.height / 1.5));
  const d = decodePng(out.png);
  const { opaqueBox } = await import("../src/utils/pngAlpha.js");
  const b = opaqueBox(d)!;
  assert.equal(b.y1 - b.y0 + 1, 500);
  assert.ok(Math.abs(d.height - 1 - b.y1 - d.height * 0.054) <= 2);
});

test("fonli PNG va PNG bo'lmagan fayl rad etiladi", () => {
  assert.throws(() => prepareCutoutPng(makeImg(400, 600, [100, 50, 299, 549], 255)), PngError);
  assert.throws(() => prepareCutoutPng(Buffer.from("not a png at all")), PngError);
  assert.throws(() => prepareCutoutPng(makeImg(100, 100, [10, 10, 50, 50], 0)), /kichik/);
});

test("rasm manzili: faqat bizning home-intro yuklamalari", () => {
  const ok = "https://api.akbw.uz/uploads/home-intro-1765000000000-123.png";
  assert.equal(cleanHomeIntro({ image: ok }).image, ok);
  assert.equal(cleanHomeIntro({ image: "https://evil.com/x.png" }).image, "");
  assert.equal(cleanHomeIntro({ image: "javascript:alert(1)" }).image, "");
});
