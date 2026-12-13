/**
 * Qoldiq (sotuvchi kiritadi, tizim sotilganini ayiradi). Toza funksiyalar — testlar: test/stock.test.ts.
 * Variant = (sizeId, colorId); mahsulotda o'lcham yoki rang bo'lmasa — null.
 * Qoldiq qatori bo'lmagan mahsulot — qoldiq kuzatilmaydi (cheksiz; import / eski mahsulotlar).
 */

/** sold — to'langan; reserved — to'lovi boşlangan (band, HOLD_MIN daqiqa), hali to'lanmagan */
export type StockRow = { productId: number; sizeId: number | null; colorId: number | null; quantity: number; sold: number; reserved?: number };
export type Variant = { sizeId: number | null; colorId: number | null };
export type StockView = Variant & { quantity: number; sold: number; available: number };

export const variantKey = (v: { sizeId?: number | null; colorId?: number | null }) => `${v.sizeId ?? "-"}:${v.colorId ?? "-"}`;

export const availableOf = (r: { quantity: number; sold: number; reserved?: number }) => Math.max(0, r.quantity - r.sold - (r.reserved ?? 0));

/** Buyurtma qatori qaysi qoldiq qatoriga tegishli: qatorda null bo'lgan o'lchov — har qanday qiymat mos */
export function matches(row: Variant, item: { sizeId?: number | null; colorId?: number | null }) {
    return (row.sizeId == null || row.sizeId === (item.sizeId ?? null)) && (row.colorId == null || row.colorId === (item.colorId ?? null));
}

/** Mahsulot qoldiq bo'yicha qaysi o'lchovlarni talab qiladi (qatorlar shunga qarab tuzilgan) */
export function dimsOf(rows: Variant[]) {
    return { size: rows.some((r) => r.sizeId != null), color: rows.some((r) => r.colorId != null) };
}

export type OrderLine = { productId: number; sizeId?: number | null; colorId?: number | null; quantity: number };

/**
 * Buyurtmani qoldiq bo'yicha tekshiradi. Qaytaradi: xatolar ro'yxati (bo'sh — hammasi bor).
 * Bir xil variant bir necha qatorda kelsa — yig'indisi tekshiriladi.
 */
export function checkOrder(lines: OrderLine[], rowsByProduct: Map<number, StockRow[]>, nameOf: (id: number) => string): string[] {
    const errors: string[] = [];
    const need = new Map<string, { productId: number; row: StockRow; qty: number }>();
    for (const l of lines) {
        const rows = rowsByProduct.get(l.productId);
        if (!rows?.length) continue; // qoldiq kuzatilmaydi
        const dims = dimsOf(rows);
        if ((dims.size && l.sizeId == null) || (dims.color && l.colorId == null)) {
            errors.push(`«${nameOf(l.productId)}»: ${dims.size && l.sizeId == null ? "ölçam" : "rang"}ni tanlang`);
            continue;
        }
        const row = rows.find((r) => matches(r, l));
        if (!row) {
            errors.push(`«${nameOf(l.productId)}»: tanlangan ölçam/rang sotuvda yöq`);
            continue;
        }
        const k = `${l.productId}|${variantKey(row)}`;
        const cur = need.get(k);
        need.set(k, { productId: l.productId, row, qty: (cur?.qty ?? 0) + l.quantity });
    }
    for (const { productId, row, qty } of need.values()) {
        const left = availableOf(row);
        if (qty > left) {
            errors.push(left === 0 ? `«${nameOf(productId)}» tugagan` : `«${nameOf(productId)}»: faqat ${left} dona qolgan`);
        }
    }
    return errors;
}

/**
 * Sotuvchi yangi qoldiqni yuboradi (hozir nechta bor). O'zgarmagan variant tegilmaydi
 * (aks holda undan oldingi sotuvlar «unutilib» qoldiq ko'payib ketardi); o'zgarganiga — quantity = yangi, set_at = hozir.
 */
export function planStockUpdate(
    current: StockRow[],
    incoming: (Variant & { quantity: number })[],
): { upsert: (Variant & { quantity: number })[]; remove: Variant[] } {
    const cur = new Map(current.map((r) => [variantKey(r), r]));
    const inc = new Map(incoming.map((r) => [variantKey(r), r]));
    const upsert: (Variant & { quantity: number })[] = [];
    for (const [k, r] of inc) {
        const c = cur.get(k);
        if (!c || availableOf(c) !== r.quantity) upsert.push({ sizeId: r.sizeId ?? null, colorId: r.colorId ?? null, quantity: r.quantity });
    }
    const remove = [...cur.entries()].filter(([k]) => !inc.has(k)).map(([, r]) => ({ sizeId: r.sizeId, colorId: r.colorId }));
    return { upsert, remove };
}

/** Kiritilgan qoldiq mahsulotning o'lcham/ranglariga mosmi: har bir variant bir marta, mavjud o'lcham/rang */
export function validateStockInput(input: (Variant & { quantity: number })[], sizes: number[], colors: number[]): string | null {
    if (!input.length) return "Qoldiqni kiriting: har bir ölçam/rang uçun neçta borligini";
    const seen = new Set<string>();
    for (const r of input) {
        if (!Number.isInteger(r.quantity) || r.quantity < 0 || r.quantity > 100000) return "Qoldiq 0 dan katta butun son bölsin";
        if (sizes.length ? r.sizeId == null || !sizes.includes(r.sizeId) : r.sizeId != null) return "Qoldiqdagi ölçam mahsulotga mos emas";
        if (colors.length ? r.colorId == null || !colors.includes(r.colorId) : r.colorId != null) return "Qoldiqdagi rang mahsulotga mos emas";
        const k = variantKey(r);
        if (seen.has(k)) return "Bir xil ölçam/rang ikki marta kiritilgan";
        seen.add(k);
    }
    return null;
}
