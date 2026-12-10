/**
 * AKBW komissiyasi (komissiya shartnomasi 5.3, 5.8–5.9, 1-ilova). Toza funksiyalar — bazaga tegmaydi.
 * Har bir sotilgan mahsulotga u qo'shilgan kundagi stavka qo'llanadi; stavka o'zgarsa,
 * yangisi faqat o'zgarishdan keyin qo'shilgan mahsulotlarga.
 */

export const DEFAULT_COMMISSION_PERCENT = 5;

export type FactoryBalance = {
    /** yetkazilgan sotuv (narx × soni) */
    earned: number;
    /** joriy stavka, % (yangi mahsulotlar uchun) */
    commission_percent: number;
    /** AKBW komissiyasi, so'm (har mahsulot o'z stavkasida) */
    commission: number;
    /** brendga tegishli: sotuv − komissiya */
    net: number;
    paid: number;
    /** AKBW qarzi: net − paid */
    debt: number;
};

export type CommissionRate = { percent: number; effective_from: Date };

export const validPercent = (p: unknown) =>
    typeof p === "number" && Number.isFinite(p) && p >= 0 ? p : DEFAULT_COMMISSION_PERCENT;

/**
 * Mahsulot qo'shilgan kundagi stavka: effective_from ≤ productCreatedAt bo'lgan eng so'nggi stavka.
 * Undan oldingi stavka bo'lmasa — eng birinchisi; tarix bo'sh bo'lsa — joriy stavka.
 * (Serverda xuddi shu qoida SQL bilan bajariladi — factoryBalance.service.ts)
 */
export function rateAt(rates: CommissionRate[], productCreatedAt: Date, current: number): number {
    if (!rates.length) return validPercent(current);
    const sorted = [...rates].sort((a, b) => a.effective_from.getTime() - b.effective_from.getTime());
    let rate = sorted[0]!.percent;
    for (const r of sorted) if (r.effective_from.getTime() <= productCreatedAt.getTime()) rate = r.percent;
    return validPercent(rate);
}

/** Bitta qator uchun komissiya (so'm) */
export const feeOf = (amount: number, percent: number) => Math.round((amount * validPercent(percent)) / 100);

/** weighted = Σ(summa × stavka) — so'mga aylantirish */
export const feeFromWeighted = (weighted: number) => Math.round(weighted / 100);

export function makeBalance(earned: number, commission: number, percent: number, paid: number): FactoryBalance {
    const net = earned - commission;
    return { earned, commission_percent: validPercent(percent), commission, net, paid, debt: net - paid };
}
