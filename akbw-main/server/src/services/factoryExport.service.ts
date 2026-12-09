import ExcelJS from "exceljs";
import { prisma } from "../db/client.js";
import { decryptPii } from "../utils/pii.util.js";

const LEGAL: Record<string, string> = { MCHJ: "MChJ", YATT: "YaTT", JISMONIY: "Jismoniy shaxs (o'zini o'zi band)" };
const STATUS: Record<string, string> = { PENDING: "Ariza (ko'rib chiqilmoqda)", ACTIVE: "Faol", REJECTED: "Rad etilgan", BLOCKED: "Bloklangan" };

/**
 * Barcha hamkorlar (arizalar ham) — Excel fayl. Har safar bazadan yangidan tuziladi, ya'ni doim joriy holat.
 * DIQQAT: faylda pasport ochiq ko'rinishda — faqat admin yuklab oladi; faylni begonaga yubormang.
 */
export async function factoriesWorkbook(): Promise<Buffer> {
    const rows = await prisma.factories.findMany({
        orderBy: { createdAt: "desc" },
        omit: { password: true, passport: false },
        include: { _count: { select: { products: true } } },
    });
    return buildFactoriesWorkbook(rows);
}

type Row = Awaited<ReturnType<typeof fetchRows>>[number];
const fetchRows = () =>
    prisma.factories.findMany({ omit: { password: true, passport: false }, include: { _count: { select: { products: true } } } });

/** Sof funksiya (testlanadi): qatorlardan Excel */
export async function buildFactoriesWorkbook(rows: Row[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = "AKBW";
    wb.created = new Date();
    const ws = wb.addWorksheet("Hamkorlar", { views: [{ state: "frozen", ySplit: 1, xSplit: 2 }] });

    const d = (v: Date | null | undefined) => v ?? null;
    ws.columns = [
        { header: "ID", key: "id", width: 6 },
        { header: "Brend nomi", key: "name", width: 24 },
        { header: "Holati", key: "status", width: 22 },
        { header: "Ariza sanasi", key: "createdAt", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Faoliyat shakli", key: "legal_type", width: 22 },
        { header: "Rasmiy nomi / F.I.Sh.", key: "legal_name", width: 30 },
        { header: "Direktor (MChJ)", key: "director_name", width: 24 },
        { header: "STIR / JShShIR", key: "inn", width: 17 },
        { header: "Pasport (jismoniy shaxs)", key: "passport", width: 16 },
        { header: "O'zini o'zi band", key: "self_employed", width: 10 },
        { header: "Telefon", key: "phone", width: 17 },
        { header: "Manzil", key: "address", width: 34 },
        { header: "BTS filiali", key: "bts", width: 14 },
        { header: "Bank", key: "bank_name", width: 18 },
        { header: "Hisob raqami", key: "bank_account", width: 24 },
        { header: "MFO", key: "bank_mfo", width: 8 },
        { header: "Login", key: "login", width: 16 },
        { header: "Login-parol yuborilgan", key: "credentials_sent_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Oferta roziligi", key: "terms_accepted_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Oferta tahriri", key: "terms_version", width: 16 },
        { header: "Rozilik IP", key: "terms_accepted_ip", width: 16 },
        { header: "Shaxsiy ma'lumot roziligi", key: "pd_consent_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Pasportga rozilik", key: "passport_consent_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Shartnoma so'ralgan", key: "contract_requested_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Shartnoma imzolangan", key: "contract_signed_at", width: 18, style: { numFmt: "dd.mm.yyyy hh:mm" } },
        { header: "Shartnoma raqami", key: "contract_number", width: 14 },
        { header: "Komissiya %", key: "commission_percent", width: 10 },
        { header: "Mahsulotlar", key: "products", width: 10 },
        { header: "Rad etish sababi", key: "reject_reason", width: 28 },
    ];

    for (const f of rows) {
        ws.addRow({
            id: f.id,
            name: f.name,
            status: STATUS[f.status] ?? f.status,
            createdAt: d(f.createdAt),
            legal_type: f.legal_type ? LEGAL[f.legal_type] : "— (eski ro'yxat)",
            legal_name: f.legal_name ?? "",
            director_name: f.director_name ?? "",
            inn: f.bank_inn ?? "",
            passport: decryptPii(f.passport) ?? "",
            self_employed: f.legal_type === "JISMONIY" ? (f.self_employed ? "Ha" : "Yo'q") : "",
            phone: f.phone,
            address: f.address,
            bts: f.bts_branch_code ? `${f.bts_region_code}-${f.bts_city_code}-${f.bts_branch_code}` : "",
            bank_name: f.bank_name ?? "",
            bank_account: f.bank_account ?? "",
            bank_mfo: f.bank_mfo ?? "",
            login: f.login,
            credentials_sent_at: d(f.credentials_sent_at),
            terms_accepted_at: d(f.terms_accepted_at),
            terms_version: f.terms_version ?? "",
            terms_accepted_ip: f.terms_accepted_ip ?? "",
            pd_consent_at: d(f.pd_consent_at),
            passport_consent_at: d(f.passport_consent_at),
            contract_requested_at: d(f.contract_requested_at),
            contract_signed_at: d(f.contract_signed_at),
            contract_number: f.contract_number ?? "",
            commission_percent: f.commission_percent,
            products: f._count.products,
            reject_reason: f.reject_reason ?? "",
        });
    }

    // raqamlar matn sifatida (Excel 0 larni va uzun raqamlarni buzmasin)
    for (const key of ["inn", "bank_account", "bank_mfo", "phone", "passport"]) ws.getColumn(key).numFmt = "@";
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF111111" } };
    head.alignment = { vertical: "middle", wrapText: true };
    head.height = 32;
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
    // jismoniy shaxslar qatorini ajratib ko'rsatish
    ws.eachRow((row, n) => {
        if (n > 1 && String(row.getCell("legal_type").value).startsWith("Jismoniy"))
            row.getCell("legal_type").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } };
    });

    return Buffer.from(await wb.xlsx.writeBuffer());
}
