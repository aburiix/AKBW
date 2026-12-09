import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";

process.env.JWT_SECRET ||= "test-secret-for-pii";
process.env.DATABASE_URL ||= "postgresql://x:x@127.0.0.1:1/x";
const { encryptPii } = await import("../src/utils/pii.util.ts");
const { buildFactoriesWorkbook, sheetPayload } = await import("../src/services/factoryExport.service.ts");

const base = {
    id: 1, name: "Zarina Style", status: "PENDING", createdAt: new Date("2026-12-09T10:00:00Z"), updatedAt: new Date(),
    legal_type: "JISMONIY", legal_name: "Karimova Zarina", director_name: null, bank_inn: "12345678901234",
    passport: encryptPii("AA1234567"), passport_hash: "h", self_employed: true, phone: "+998901234567", address: "Toshkent",
    bts_region_code: "", bts_city_code: "", bts_branch_code: "", bank_name: null, bank_account: "00012345678901234567", bank_mfo: "00873",
    login: "zarina", credentials_sent_at: null, terms_accepted_at: new Date(), terms_version: "1.1", terms_accepted_ip: "1.2.3.4",
    pd_consent_at: new Date(), passport_consent_at: new Date(), contract_requested_at: null, contract_signed_at: null, contract_number: null, commission_percent: 5,
    reject_reason: null, _count: { products: 3 },
};

test("Excel: sarlavha, pasport ochilgan, raqamlar matn sifatida", async () => {
    const buf = await buildFactoriesWorkbook([base as never]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);
    const ws = wb.getWorksheet("Hamkorlar")!;
    assert.equal(ws.getRow(1).getCell(1).value, "ID");
    const r = ws.getRow(2);
    const byHeader = (h: string) => {
        let col = 0;
        ws.getRow(1).eachCell((c, n) => { if (c.value === h) col = n; });
        return r.getCell(col).value;
    };
    assert.equal(byHeader("Brend nomi"), "Zarina Style");
    assert.equal(byHeader("Pasport (jismoniy shaxs)"), "AA1234567");
    assert.equal(byHeader("Hisob raqami"), "00012345678901234567");
    assert.equal(byHeader("O'zini o'zi band"), "Ha");
    assert.equal(byHeader("Mahsulotlar"), 3);
});

test("Google Sheets: pasport niqoblangan, sana matn (Toshkent), Excel bilan bir xil ustunlar", () => {
    const p = sheetPayload([base as never]);
    const col = (h: string) => p.rows[0]![p.headers.indexOf(h)];
    assert.equal(p.headers[0], "ID");
    assert.equal(p.rows[0]!.length, p.headers.length);
    assert.equal(col("Pasport (jismoniy shaxs)"), "AA*****67");
    assert.ok(!JSON.stringify(p).includes("AA1234567"));
    assert.equal(col("Ariza sanasi"), "09.12.2026 15:00");
    assert.equal(col("STIR / JShShIR"), "12345678901234");
});
