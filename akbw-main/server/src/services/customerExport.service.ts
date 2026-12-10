import { prisma } from "../db/client.js";
import { tashkent } from "./factoryExport.service.js";

/**
 * Google Sheets «Mijozlar» varağı: mijoz va uning xaridlari (manzil yuborilmaydi).
 * Toifa: Doimiy xaridor (3+ tölangan) / Xaridor (1+) / Buyurtma bergan / Yangi.
 */
const loadCustomers = (where: { id?: string } = {}) =>
    prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
            id: true, name: true, lastName: true, phone: true, gender: true, birthDate: true, region: true, district: true,
            email: true, createdAt: true, availableBonus: true, totalEarnedBonus: true,
            referrer: { select: { name: true, lastName: true } },
            _count: { select: { referrals: true } },
            orders: { select: { state: true, total_price: true, createdAt: true } },
        },
    });
export type CustomerRow = Awaited<ReturnType<typeof loadCustomers>>[number];
export const loadCustomerRows = loadCustomers;

export function customerSegment(paid: number, all: number) {
    if (paid >= 3) return "Doimiy xaridor";
    if (paid >= 1) return "Xaridor";
    if (all >= 1) return "Buyurtma bergan (tölanmagan)";
    return "Yangi (buyurtma yöq)";
}

const ageOf = (b: Date | null) => {
    if (!b) return "";
    const n = new Date();
    let a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a > 0 && a < 120 ? a : "";
};
const GENDER: Record<string, string> = { male: "Erkak", female: "Ayol", MALE: "Erkak", FEMALE: "Ayol" };

const HEADERS = [
    "Mijoz ID", "Ism", "Familiya", "Telefon", "Jinsi", "Tuğilgan sana", "Yoşi", "Viloyat", "Tuman", "Email",
    "Röyxatdan ötgan", "Toifa", "Buyurtmalar", "Tölangan", "Bekor qilingan", "Jami xarid (söm)", "Oxirgi buyurtma",
    "Bonus (mavjud)", "Jami bonus", "Taklif qilganlari", "Kim taklif qilgan",
];

export function customerSheetPayload(rows: CustomerRow[]) {
    return {
        sheet: "Mijozlar",
        group: {
            col: "Toifa",
            items: [["Doimiy", "#C8E6C9"], ["Xaridor", "#E8F5E9"], ["Buyurtma", "#FFF8E1"], ["Yangi", "#F5F5F5"]],
            fallback: "#FFFFFF",
        },
        status: null,
        order: { col: "Röyxatdan ötgan", desc: true },
        headers: HEADERS,
        rows: rows.map((u) => {
            const paid = u.orders.filter((o) => o.state === "PAID");
            const last = u.orders.reduce<Date | null>((m, o) => (!m || o.createdAt > m ? o.createdAt : m), null);
            return [
                u.id.slice(0, 8), u.name, u.lastName, u.phone, GENDER[u.gender] ?? u.gender ?? "",
                u.birthDate ? tashkent(u.birthDate).slice(0, 10) : "", ageOf(u.birthDate), u.region ?? "", u.district ?? "", u.email ?? "",
                tashkent(u.createdAt), customerSegment(paid.length, u.orders.length),
                u.orders.length, paid.length, u.orders.filter((o) => o.state === "CANCELLED").length,
                paid.reduce((s, o) => s + o.total_price, 0), last ? tashkent(last) : "",
                u.availableBonus, u.totalEarnedBonus, u._count.referrals,
                u.referrer ? `${u.referrer.name} ${u.referrer.lastName}`.trim() : "",
            ];
        }),
    };
}
