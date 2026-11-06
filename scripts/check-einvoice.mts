/**
 * Tests for the e-invoicing tools' logic (src/lib/einvoice). Run with
 * `npm run test:einvoice`; it is also part of `npm run build`. Node 22 runs
 * this file directly (type stripping), so imports carry the .ts extension.
 */

import assert from "node:assert/strict";
import { cleanTrn, parseDate, parseNumber, parseRate } from "../src/lib/einvoice/values.ts";
import { parseCsv, parseXlsx } from "../src/lib/einvoice/read-file.ts";
import { detectHeaderRow, proposeMapping } from "../src/lib/einvoice/fields.ts";
import { runCheck, type RuleId } from "../src/lib/einvoice/check.ts";
import { assess, type ReadinessRules } from "../src/lib/einvoice/readiness.ts";
import { sampleCsv, sampleRows } from "../src/lib/einvoice/sample.ts";

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

await test("numbers", () => {
  assert.equal(parseNumber("AED 1,200.50")?.toFixed(2), "1200.50");
  assert.equal(parseNumber("(150.00)")?.toFixed(2), "-150.00");
  assert.equal(parseNumber("150.00-")?.toFixed(2), "-150.00");
  assert.equal(parseNumber("12 units"), null);
  assert.equal(parseNumber(""), null);
  assert.equal(parseRate("5%")?.toNumber(), 5);
  assert.equal(parseRate("0.05")?.toNumber(), 5);
  // Decimal, not float: 0.1 + 0.2 is exactly 0.3.
  assert.equal(parseNumber("0.1")!.plus(parseNumber("0.2")!).toString(), "0.3");
});

await test("dates", () => {
  assert.equal(parseDate("03/11/2026"), "2026-11-03");
  assert.equal(parseDate("2026-11-03"), "2026-11-03");
  assert.equal(parseDate("3-Nov-26"), "2026-11-03");
  assert.equal(parseDate("3 November 2026"), "2026-11-03");
  assert.equal(parseDate("46329"), "2026-11-03");
  assert.equal(parseDate("31/02/2026"), null);
  assert.equal(parseDate("someday"), null);
});

await test("TRNs", () => {
  assert.deepEqual(cleanTrn("100 528 417 360 003"), { digits: "100528417360003", hadSymbols: true });
  assert.deepEqual(cleanTrn("100528417360003"), { digits: "100528417360003", hadSymbols: false });
});

await test("CSV", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\n\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  assert.deepEqual(parseCsv("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv(sampleCsv()), sampleRows());
});

/** A minimal XLSX built in memory: deflated entries, shared and inline strings. */
async function buildXlsx(entries: Record<string, string>): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const nameBytes = encoder.encode(name);
    const raw = encoder.encode(text);
    const stream = new Blob([raw] as BlobPart[]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const data = new Uint8Array(await new Response(stream).arrayBuffer());
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, centrals.length, true);
  ev.setUint16(10, centrals.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  return (await new Blob([...locals, ...centrals, end] as BlobPart[]).arrayBuffer());
}

await test("XLSX", async () => {
  const buffer = await buildXlsx({
    "xl/workbook.xml": '<workbook><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/sharedStrings.xml": "<sst><si><t>Invoice No</t></si><si><t>Customer</t></si><si><r><t>Tom &amp; </t></r><r><t>Co</t></r></si></sst>",
    "xl/worksheets/sheet1.xml":
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>' +
      '<row r="3"><c r="A3" t="inlineStr"><is><t>INV-1</t></is></c><c r="B3"><v>46329</v></c><c r="C3" t="s"><v>2</v></c></row></sheetData></worksheet>',
  });
  assert.deepEqual(await parseXlsx(buffer), [["Invoice No", "", "Customer"], ["INV-1", "46329", "Tom & Co"]]);
});

await test("mapping", () => {
  const rows = [["Sales register"], ...sampleRows()];
  const header = detectHeaderRow(rows);
  assert.equal(header, 1);
  const mapping = proposeMapping(rows[header]);
  assert.equal(mapping.invoice_number, 0);
  assert.equal(mapping.original_invoice_number, 3);
  assert.equal(mapping.seller_trn, 4);
  assert.equal(mapping.buyer_trn, 6);
  assert.equal(mapping.unit_price, 11);
  assert.equal(mapping.line_net_amount, 13);
  assert.equal(mapping.vat_rate, 14);
  assert.equal(mapping.vat_amount, 15);
  assert.equal(mapping.vat_category, null);
});

await test("sample finds every planted problem, and only those", () => {
  const rows = sampleRows();
  const result = runCheck(rows, 0, proposeMapping(rows[0]), { today: "2026-11-07" });
  const found = new Set(result.groups.map((g) => g.rule));
  const expected: RuleId[] = ["UAE-L-002", "UAE-L-005", "UAE-L-007", "UAE-L-008", "UAE-L-010", "UAE-L-012", "UAE-L-014", "UAE-L-015", "UAE-I-003", "UAE-I-006"];
  assert.deepEqual([...found].sort(), [...expected].sort());
  assert.equal(result.lines, 11);
  assert.equal(result.invoices, 9);
  const at = (rule: RuleId) => result.groups.find((g) => g.rule === rule)!;
  assert.deepEqual(at("UAE-L-012").examples, ["6"]);
  assert.deepEqual(at("UAE-L-010").examples, ["8"]);
  assert.deepEqual(at("UAE-I-006").examples, ["INV-2026-1044"]);
  // Errors on rows 6, 7, 8, 9, 10 and 11: 5 of 11 clean.
  assert.equal(result.cleanLines, 5);
  assert.equal(result.readiness, 45);
});

await test("missing columns block the file", () => {
  const rows = [["Invoice No", "Customer"], ["INV-1", "Quillon Stores"]];
  const result = runCheck(rows, 0, proposeMapping(rows[0]), { today: "2026-11-07" });
  const missing = result.groups.filter((g) => g.rule === "UAE-F-001").map((g) => g.field);
  assert.ok(missing.includes("seller_trn") && missing.includes("vat_amount"));
  assert.equal(result.readiness, 0);
  const withBox = runCheck(rows, 0, proposeMapping(rows[0]), { today: "2026-11-07", sellerTrn: "100482736150003" });
  assert.ok(!withBox.groups.some((g) => g.rule === "UAE-F-001" && g.field === "seller_trn"));
});

await test("readiness", () => {
  const rules: ReadinessRules = {
    deadlines: {
      large: { aspBy: "2026-07-31", liveFrom: "2027-01-01" },
      other: { aspBy: "2027-03-31", liveFrom: "2027-07-01" },
      government: { aspBy: "2027-03-31", liveFrom: "2027-10-01" },
    },
    perMonthNoSystem: 5000,
    perInvoice: 100,
    perInvoiceMonthlyCap: 5000,
  };
  const large = assess({ entity: "business", revenue: "50m_plus", sells: "b2b", asp: "not_started", invoicing: "spreadsheets", monthlyInvoices: 30 }, rules, "2026-11-07");
  assert.equal(large.group, "large");
  assert.equal(large.aspPassed, true);
  assert.equal(large.daysToLive, 55);
  assert.equal(large.actions[0], "appoint_asp_now");
  assert.equal(large.penalty.invoices.toNumber(), 3000);
  assert.equal(large.penalty.total.toNumber(), 8000);
  const capped = assess({ entity: "business", revenue: "under_50m", sells: "both", asp: "appointed", invoicing: "erp", monthlyInvoices: 400 }, rules, "2026-11-07");
  assert.equal(capped.group, "other");
  assert.equal(capped.penalty.invoices.toNumber(), 5000);
  assert.ok(!capped.actions.includes("appoint_asp"));
  const b2c = assess({ entity: "business", revenue: "under_50m", sells: "b2c_only", asp: "not_started", invoicing: "software", monthlyInvoices: 10 }, rules, "2026-11-07");
  assert.equal(b2c.inScope, false);
  assert.deepEqual(b2c.actions, ["watch_b2c"]);
});

console.log(`e-invoicing checks: ${passed} passed`);
