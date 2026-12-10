import ExcelJS from "exceljs";
import { prisma } from "../db/client.js";
import { decryptPii, maskPassport } from "../utils/pii.util.js";

const LEGAL: Record<string, string> = { MCHJ: "MChJ", YATT: "YaTT", JISMONIY: "Jismoniy shaxs (o'zini o'zi band)" };
const STATUS: Record<string, string> = { PENDING: "Ariza (ko'rib chiqilmoqda)", ACTIVE: "Faol", REJECTED: "Rad etilgan", BLOCKED: "Bloklangan" };

const fetchRows = (where: { id?: number } = {}) =>
    prisma.factories.findMany({
        where,
        orderBy: { createdAt: "desc" },
        omit: { password: true, passport: false },
        include: { _count: { select: { products: true } } },
    });
export type FactoryRow = Awaited<ReturnType<typeof fetchRows>>[number];

type Val = string | number | Date | null;
interface Col {
    header: string;
    key: string;
    width: number;
    date?: boolean;
    text?: boolean;
    /** fullPassport: Excel da to'liq, Google Sheets da niqoblangan (ma'lumot O'zbekistondan chiqmasin) */
    get: (f: FactoryRow, o: { fullPassport: boolean }) => Val;
}

/** Bitta ro'yxat — Excel ham, Google Sheets ham shundan quriladi */
export const COLUMNS: Col[] = [
    { header: "ID", key: "id", width: 6, get: (f) => f.id },
    { header: "Brend nomi", key: "name", width: 24, get: (f) => f.name },
    { header: "Holati", key: "status", width: 22, get: (f) => STATUS[f.status] ?? f.status },
    { header: "Ariza sanasi", key: "createdAt", width: 18, date: true, get: (f) => f.createdAt },
    { header: "Faoliyat shakli", key: "legal_type", width: 22, get: (f) => (f.legal_type ? LEGAL[f.legal_type] ?? f.legal_type : "— (eski ro'yxat)") },
    { header: "Rasmiy nomi / F.I.Sh.", key: "legal_name", width: 30, get: (f) => f.legal_name ?? "" },
    { header: "Direktor (MChJ)", key: "director_name", width: 24, get: (f) => f.director_name ?? "" },
    { header: "STIR / JShShIR", key: "inn", width: 17, text: true, get: (f) => f.bank_inn ?? "" },
    {
        header: "Pasport (jismoniy shaxs)", key: "passport", width: 16, text: true,
        get: (f, o) => { const p = decryptPii(f.passport); return (o.fullPassport ? p : maskPassport(p)) ?? ""; },
    },
    { header: "O'zini o'zi band", key: "self_employed", width: 10, get: (f) => (f.legal_type === "JISMONIY" ? (f.self_employed ? "Ha" : "Yo'q") : "") },
    { header: "Telefon", key: "phone", width: 17, text: true, get: (f) => f.phone },
    { header: "Manzil", key: "address", width: 34, get: (f) => f.address },
    { header: "BTS filiali", key: "bts", width: 14, get: (f) => (f.bts_branch_code ? `${f.bts_region_code}-${f.bts_city_code}-${f.bts_branch_code}` : "") },
    { header: "Bank", key: "bank_name", width: 18, get: (f) => f.bank_name ?? "" },
    { header: "Hisob raqami", key: "bank_account", width: 24, text: true, get: (f) => f.bank_account ?? "" },
    { header: "MFO", key: "bank_mfo", width: 8, text: true, get: (f) => f.bank_mfo ?? "" },
    { header: "Login", key: "login", width: 16, get: (f) => f.login },
    { header: "Login-parol yuborilgan", key: "credentials_sent_at", width: 18, date: true, get: (f) => f.credentials_sent_at },
    { header: "Oferta roziligi", key: "terms_accepted_at", width: 18, date: true, get: (f) => f.terms_accepted_at },
    { header: "Oferta tahriri", key: "terms_version", width: 16, get: (f) => f.terms_version ?? "" },
    { header: "Rozilik IP", key: "terms_accepted_ip", width: 16, get: (f) => f.terms_accepted_ip ?? "" },
    { header: "Shaxsiy ma'lumot roziligi", key: "pd_consent_at", width: 18, date: true, get: (f) => f.pd_consent_at },
    { header: "Pasportga rozilik", key: "passport_consent_at", width: 18, date: true, get: (f) => f.passport_consent_at },
    { header: "Shartnoma so'ralgan", key: "contract_requested_at", width: 18, date: true, get: (f) => f.contract_requested_at },
    { header: "Shartnoma imzolangan", key: "contract_signed_at", width: 18, date: true, get: (f) => f.contract_signed_at },
    { header: "Shartnoma raqami", key: "contract_number", width: 14, get: (f) => f.contract_number ?? "" },
    { header: "Komissiya %", key: "commission_percent", width: 10, get: (f) => f.commission_percent },
    { header: "Mahsulotlar", key: "products", width: 10, get: (f) => f._count.products },
    { header: "Rad etish sababi", key: "reject_reason", width: 28, get: (f) => f.reject_reason ?? "" },
];

/** Toshkent vaqti, matn: 09.12.2026 21:15 */
export const tashkent = (d: Date) =>
    new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
        .format(d)
        .replace(",", "");

/** Google Sheets uchun: sarlavhalar va qatorlar (pasport niqoblangan, sanalar matn) */
export function sheetPayload(rows: FactoryRow[]) {
    return {
        sheet: "Hamkorlar",
        // jadvalda: qator rangi — faoliyat turi, «Holati» katagi — holat; tartib: tur → holat → ID (yangisi tepada)
        group: { col: "Faoliyat shakli", items: [["MChJ", "#E8EAF6"], ["YaTT", "#E1F5FE"], ["Jismoniy", "#FFF3E0"]], fallback: "#F5F5F5" },
        status: { col: "Holati", items: [["Ariza", "#FFE082"], ["Faol", "#A5D6A7"], ["Bloklangan", "#CFD8DC"], ["Rad", "#EF9A9A"]] },
        order: { col: "ID", desc: true },
        headers: COLUMNS.map((c) => c.header),
        rows: rows.map((f) =>
            COLUMNS.map((c) => {
                const v = c.get(f, { fullPassport: false });
                return v instanceof Date ? tashkent(v) : v ?? "";
            }),
        ),
    };
}
export const loadFactoryRows = fetchRows;

/** Barcha hamkorlar (arizalar ham) — Excel. Har safar bazadan; pasport to'liq — faqat admin. */
export async function factoriesWorkbook(): Promise<Buffer> {
    return buildFactoriesWorkbook(await fetchRows());
}

/** Sof funksiya (testlanadi): qatorlardan Excel */
export async function buildFactoriesWorkbook(rows: FactoryRow[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = "AKBW";
    wb.created = new Date();
    const ws = wb.addWorksheet("Hamkorlar", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });
    ws.columns = COLUMNS.map((c) => ({
        header: c.header,
        key: c.key,
        width: c.width,
        ...(c.date ? { style: { numFmt: "dd.mm.yyyy hh:mm" } } : {}),
    }));
    for (const f of rows) {
        const r: Record<string, Val> = {};
        for (const c of COLUMNS) r[c.key] = c.get(f, { fullPassport: true });
        ws.addRow(r);
    }
    // raqamlar matn sifatida (0 lar va uzun raqamlar buzilmasin)
    for (const c of COLUMNS) if (c.text) ws.getColumn(c.key).numFmt = "@";
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF111111" } };
    head.alignment = { vertical: "middle", wrapText: true };
    head.height = 32;
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
    ws.eachRow((row, n) => {
        if (n > 1 && String(row.getCell("legal_type").value).startsWith("Jismoniy"))
            row.getCell("legal_type").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } };
    });
    return Buffer.from(await wb.xlsx.writeBuffer());
}
