import type { PageCandidates } from "@/types/product";

/**
 * 1688 mahsulot sahifasi (detail.1688.com/offer/<id>.html).
 * 1688 ma'lumotni oddiy saytlardagidek (JSON-LD, og:) bermaydi — sahifa ichidagi
 * `window.context = (function…)(window.contextPath, {...})` skriptida saqlaydi:
 *   gallery.fields.offerImgList     — mahsulot rasmlari
 *   productTitle.fields.title       — nom (global saytda inglizcha, xitoy saytida xitoycha)
 *   mainPrice.fields.priceModel     — narxlar (CNY), finalPriceModel.offerMinPrice
 *   productAttributes.fields.data   — mato, tarkib, uslub…
 *   Root.fields.dataJson.skuModel   — rang/o'lcham variantlari
 *   shippingServices.fields.skuWeight — variant vazni (kg)
 * Content script sahifa o'zgaruvchisini ko'ra olmaydi, shuning uchun skript matnini o'qib, JSON qilib ajratamiz
 * (JS obyektida raqamli kalitlar qo'shtirnoqsiz — ularni tuzatamiz).
 */

export interface Extra1688 {
  source: "1688";
  offerId: string;
  skuText: string;
  weightKg: number | null;
  gallery: string[];
}

type Json = Record<string, any>;

function readContext(): Json | null {
  for (const s of Array.from(document.scripts)) {
    const text = s.textContent ?? "";
    const at = text.indexOf("window.context=");
    if (at < 0) continue;
    const marker = "(window.contextPath,";
    const start = text.indexOf(marker, at);
    if (start < 0) continue;
    const body = text.slice(start + marker.length);
    // oxirgi ")" gacha — JSON obyektning o'zi
    const end = body.lastIndexOf(")");
    const raw = (end > 0 ? body.slice(0, end) : body).replace(/([{,])(\d+):/g, '$1"$2":');
    try {
      return JSON.parse(raw) as Json;
    } catch {
      // ba'zan skript oxirida qo'shimcha kod bo'ladi — obyekt oxirini qavslar bo'yicha topamiz
      const obj = balancedObject(raw);
      if (obj) {
        try {
          return JSON.parse(obj) as Json;
        } catch {
          /* davom */
        }
      }
    }
  }
  return null;
}

/** Matn boshidagi {...} obyektini qavslar muvozanati bo'yicha ajratadi (satr ichidagi qavslarni hisobga olmaydi) */
function balancedObject(s: string): string | null {
  const i = s.indexOf("{");
  if (i < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return s.slice(i, k + 1);
  }
  return null;
}

const decode = (s: string) => {
  const t = document.createElement("textarea");
  t.innerHTML = s;
  return t.value;
};

const fields = (data: Json, key: string): Json => (data?.[key]?.fields ?? {}) as Json;

export function is1688Detail(): boolean {
  return /(^|\.)1688\.com$/i.test(location.hostname) && /\/offer\/\d+\.html/i.test(location.pathname);
}

export function extract1688(): (PageCandidates & { extra: Extra1688 }) | null {
  if (!is1688Detail()) return null;
  const ctx = readContext();
  const data = ctx?.result?.data as Json | undefined;
  if (!data) return null;

  const gallery = fields(data, "gallery");
  const titleF = fields(data, "productTitle");
  const priceF = fields(data, "mainPrice");
  const dataJson = (fields(data, "Root").dataJson ?? {}) as Json;
  const sku = (dataJson.skuModel ?? {}) as Json;

  // Nom
  const titles = [...new Set([titleF.title, gallery.subject].filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()))];

  // Narx (CNY): eng kichik narx — asosiy variant
  const prices: number[] = [];
  const pm = priceF.priceModel as Json | undefined;
  for (const p of (pm?.currentPrices ?? []) as Json[]) prices.push(Number(p?.price));
  const fpm = (priceF.finalPriceModel?.tradeWithoutPromotion ?? {}) as Json;
  prices.push(Number(fpm.offerMinPrice));
  const minPrice = Math.min(...prices.filter((n) => Number.isFinite(n) && n > 0));
  const priceText = Number.isFinite(minPrice) ? `¥${minPrice.toFixed(2)}` : "";
  const range = typeof fpm.offerPriceDisplay === "string" && fpm.offerPriceDisplay ? `¥${fpm.offerPriceDisplay}` : "";

  // Rasmlar: galereya (asosiy), keyin variant rasmlari
  const imgs: string[] = [];
  const pushImg = (u: unknown) => {
    if (typeof u !== "string" || !u) return;
    const abs = u.startsWith("//") ? `https:${u}` : u.startsWith("img/") ? `https://cbu01.alicdn.com/${u}` : u;
    if (/^https?:\/\//.test(abs) && !imgs.includes(abs)) imgs.push(abs);
  };
  for (const u of (gallery.offerImgList ?? gallery.mainImage ?? []) as unknown[]) pushImg(u);
  const galleryCount = imgs.length;
  for (const prop of (sku.skuProps ?? []) as Json[]) for (const v of (prop.value ?? []) as Json[]) pushImg(v.imageUrl);

  // Variantlar matni (AI rang/o'lchamni shundan aniqlaydi)
  const skuLines = ((sku.skuProps ?? []) as Json[])
    .map((p) => `${decode(String(p.prop ?? ""))}: ${((p.value ?? []) as Json[]).map((v) => decode(String(v.name ?? ""))).join(", ")}`)
    .filter((l) => l.trim() !== ":");

  // Xususiyatlar → tavsif
  const attrs = ((fields(data, "productAttributes").data ?? []) as Json[])
    .filter((a) => a?.name && a?.value && !/^(Product code|Brand|货号|品牌)$/i.test(String(a.name)))
    .map((a) => `${decode(String(a.name))}: ${decode(String(a.value))}`);
  const description = [range && `Narx oralig'i: ${range}`, ...attrs].filter(Boolean).join("\n");

  // Vazn (kg): variantlar vaznining eng kattasi, bo'lmasa unitWeight
  const sw = (fields(data, "shippingServices").skuWeight ?? {}) as Record<string, number>;
  const weights = Object.values(sw).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const unitW = Number(fields(data, "productPackInfo").unitWeight);
  const weightKg = weights.length ? Math.max(...weights) : Number.isFinite(unitW) && unitW > 0 ? unitW : null;

  const offerId = String(gallery.offerId ?? location.pathname.match(/offer\/(\d+)/)?.[1] ?? "");

  return {
    title: titles.map((value) => ({ value: decode(value), source: "1688" })),
    price: [priceText, range].filter(Boolean).map((value) => ({ value, source: "1688" })),
    description: description ? [{ value: description, source: "1688" }] : [],
    images: imgs,
    extra: { source: "1688", offerId, skuText: skuLines.join("\n"), weightKg, gallery: imgs.slice(0, Math.max(1, galleryCount)) },
  };
}
