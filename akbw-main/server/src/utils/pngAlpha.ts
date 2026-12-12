/**
 * Fonsiz (shaffof) PNG tekshiruvi va bo'sh çetlarini qirqish — qo'shimça kutubxonasiz (faqat zlib).
 *
 * Bosh sahifa «AKBW haqida» paneli rasmi uçun: admin yangi rasm yuklasa,
 * - faqat PNG, shaffof fon (çet piksellarining köpçiligi şaffof) bölişi şart;
 * - rasm atrofidagi şaffof joy qirqilib, standart juftlik rasmi «kadri»ga (2:3, bir xil çet) joylanadi —
 *   shunda har qanday rasm panelda bir xil ölçamda turadi.
 */
import zlib from "zlib";

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const MAX_SIDE = 4096;
export const MIN_SIDE = 300;

export class PngError extends Error {}

type Decoded = { width: number; height: number; rgba: Buffer };

function paeth(a: number, b: number, c: number) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** PNG → RGBA (8 bit). Interlace'siz, bit çuqurligi 8 yoki 16. */
export function decodePng(buf: Buffer): Decoded {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIG)) throw new PngError("Fayl PNG emas");
  let pos = 8;
  let width = 0, height = 0, depth = 0, ctype = 0, interlace = 0;
  let palette: Buffer | null = null, trns: Buffer | null = null;
  const idat: Buffer[] = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (pos + 12 + len > buf.length) throw new PngError("PNG fayl buzilgan");
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8]!;
      ctype = data[9]!;
      interlace = data[12]!;
    } else if (type === "PLTE") palette = Buffer.from(data);
    else if (type === "tRNS") trns = Buffer.from(data);
    else if (type === "IDAT") idat.push(Buffer.from(data));
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (!width || !height) throw new PngError("PNG fayl buzilgan");
  if (width > MAX_SIDE || height > MAX_SIDE) throw new PngError(`Rasm juda katta (eng ko'pi ${MAX_SIDE}px)`);
  if (interlace) throw new PngError("Interlaced PNG qo'llanmaydi — rasmni oddiy PNG qilib qayta saqlang");
  const hasAlpha = ctype === 6 || ctype === 4 || (ctype === 3 && trns);
  if (!hasAlpha) throw new PngError("Rasmda shaffof fon yo'q — fonsiz PNG yuklang");
  if (ctype === 3 ? ![1, 2, 4, 8].includes(depth) : depth !== 8 && depth !== 16) {
    throw new PngError("Bu PNG turi qo'llanmaydi — 8 bitli RGBA PNG qilib saqlang");
  }

  const channels = ctype === 6 ? 4 : ctype === 4 ? 2 : 1;
  const bpp = Math.max(1, (channels * depth) >> 3); // filtr uçun bayt/piksel
  const stride = Math.ceil((width * channels * depth) / 8);
  let raw: Buffer;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: (stride + 1) * height + 16 });
  } catch {
    throw new PngError("PNG fayl buzilgan");
  }
  if (raw.length < (stride + 1) * height) throw new PngError("PNG fayl buzilgan");

  const rgba = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!;
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp]! : 0;
      const b = prev[x]!;
      const c = x >= bpp ? prev[x - bpp]! : 0;
      const v = line[x]!;
      line[x] =
        f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : f === 4 ? v + paeth(a, b, c) : v;
    }
    if (f > 4) throw new PngError("PNG fayl buzilgan");
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (ctype === 3) {
        const per = 8 / depth;
        const byte = line[Math.floor(x / per)]!;
        const idx = (byte >> ((per - 1 - (x % per)) * depth)) & ((1 << depth) - 1);
        rgba[o] = palette?.[idx * 3] ?? 0;
        rgba[o + 1] = palette?.[idx * 3 + 1] ?? 0;
        rgba[o + 2] = palette?.[idx * 3 + 2] ?? 0;
        rgba[o + 3] = trns && idx < trns.length ? trns[idx]! : 255;
      } else {
        const s = depth === 16 ? 2 : 1; // 16 bitda yuqori bayt olinadi
        const p = x * channels * s;
        if (ctype === 6) {
          rgba[o] = line[p]!;
          rgba[o + 1] = line[p + s]!;
          rgba[o + 2] = line[p + 2 * s]!;
          rgba[o + 3] = line[p + 3 * s]!;
        } else {
          rgba[o] = rgba[o + 1] = rgba[o + 2] = line[p]!;
          rgba[o + 3] = line[p + s]!;
        }
      }
    }
    prev = line;
  }
  return { width, height, rgba };
}

/** Çet piksellarining qançasi şaffof (0..1) */
export function borderTransparency({ width, height, rgba }: Decoded, threshold = 24) {
  let total = 0, clear = 0;
  const check = (x: number, y: number) => {
    total++;
    if (rgba[(y * width + x) * 4 + 3]! <= threshold) clear++;
  };
  for (let x = 0; x < width; x++) {
    check(x, 0);
    check(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    check(0, y);
    check(width - 1, y);
  }
  return total ? clear / total : 0;
}

/** Ko'rinadigan qism (alpha > threshold) chegarasi */
export function opaqueBox({ width, height, rgba }: Decoded, threshold = 8) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3]! > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(b: Buffer) {
  let c = -1;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** RGBA → PNG (8 bit, filtr «Sub» — kiçikroq fayl) */
export function encodePng(width: number, height: number, rgba: Buffer): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const o = y * (stride + 1);
    raw[o] = 1;
    for (let x = 0; x < stride; x++) {
      const v = rgba[y * stride + x]!;
      const left = x >= 4 ? rgba[y * stride + x - 4]! : 0;
      raw[o + 1 + x] = (v - left) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    SIG,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Yuklangan rasmni tekshiradi va şaffof çetlarini qirqadi.
 * Xato bölsa PngError (o'zbekça sabab bilan).
 */
export function prepareCutoutPng(buf: Buffer) {
  const img = decodePng(buf);
  if (Math.min(img.width, img.height) < MIN_SIDE) {
    throw new PngError(`Rasm juda kichik (kamida ${MIN_SIDE}px)`);
  }
  if (borderTransparency(img) < 0.6) {
    throw new PngError("Rasm fonsiz emas: çetlari şaffof bo'lishi kerak. Fonni olib tashlab, PNG qilib saqlang");
  }
  const box = opaqueBox(img);
  if (!box) throw new PngError("Rasm butunlay şaffof — unda hech narsa yo'q");
  const fw = box.x1 - box.x0 + 1, fh = box.y1 - box.y0 + 1;
  // Standart juftlik rasmi (1024×1536) nisbatlari: odamlar balandlikning 85,2% i, pastda 5,4% bo'sh joy,
  // eni 73,6% — yangi rasm ham shu «kadr»ga joylanadi, shunda panelda bir xil ölçamda turadi.
  const H = Math.ceil(Math.max(fh / 0.852, (fw / 0.736) * 1.5));
  const W = Math.ceil(H / 1.5);
  const ox = Math.round((W - fw) / 2);
  const oy = Math.round(H * (1 - 0.054)) - fh;
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < fh; y++) {
    const ty = oy + y;
    if (ty < 0 || ty >= H) continue;
    img.rgba.copy(out, (ty * W + ox) * 4, ((box.y0 + y) * img.width + box.x0) * 4, ((box.y0 + y) * img.width + box.x0 + fw) * 4);
  }
  const w = W, h = H;
  return { png: encodePng(w, h, out), width: w, height: h };
}
