/**
 * Tests for the e-invoicing tools' logic (src/lib/einvoice). Run with
 * `npm run test:einvoice`; it is also part of `npm run build`. Node 22 runs
 * this file directly (type stripping), so imports carry the .ts extension.
 */

import assert from "node:assert/strict";
import { cleanTrn, parseDate, parseNumber, parseRate } from "../src/lib/einvoice/values.ts";
import { parseCsv, parseXlsx, unzipBytes } from "../src/lib/einvoice/read-file.ts";
import { checkPdfInvoices, extractInvoice, groupLines, type TextItem } from "../src/lib/einvoice/pdf-check.ts";
import { detectHeaderRow, proposeMapping } from "../src/lib/einvoice/fields.ts";
import { runCheck, type RuleId } from "../src/lib/einvoice/check.ts";
import { assess, type ReadinessRules } from "../src/lib/einvoice/readiness.ts";
import { sampleCsv, sampleRows } from "../src/lib/einvoice/sample.ts";
import { estimatePenalty } from "../src/lib/einvoice/penalty.ts";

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
  // Invoices with errors: 1043, 1046, 1047 (October), 1048, CN-0087 (November), 1045 (31/02, no month).
  assert.deepEqual(result.errorInvoicesByMonth, { "2026-10": 3, "": 1, "2026-11": 2 });
  const estimate = estimatePenalty(result.errorInvoicesByMonth, { perInvoice: 100, perInvoiceMonthlyCap: 5000 })!;
  assert.equal(estimate.invoices, 6);
  assert.equal(estimate.perMonth.toNumber(), 300);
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

await test("penalty estimate", () => {
  const rules = { perInvoice: 100, perInvoiceMonthlyCap: 5000 };
  assert.equal(estimatePenalty({}, rules), null);
  assert.equal(estimatePenalty({ "2026-10": 80 }, rules)!.perMonth.toNumber(), 5000);
  assert.equal(estimatePenalty({ "": 7 }, rules)!.perMonth.toNumber(), 700);
  assert.equal(estimatePenalty({ "2026-10": 4, "2026-11": 9, "": 30 }, rules)!.perMonth.toNumber(), 900);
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

/** A one-page PDF with the given lines of text, top to bottom, like a simple invoice. */
function buildPdf(lines: [number, number, string][]): Uint8Array {
  const esc = (t: string) => t.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = lines.map(([x, y, t]) => `BT /F1 10 Tf ${x} ${y} Td (${esc(t)}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) body += `${String(o).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(body);
}

async function pdfLines(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: bytes, disableFontFace: true, verbosity: 0 });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  for (const item of content.items) if ("str" in item) items.push({ str: item.str, x: item.transform[4], y: item.transform[5] });
  await task.destroy();
  return groupLines(items);
}

// Invented supplier and customer; 1,225.40 + 61.27 VAT = 1,286.67.
const GOOD: [number, number, string][] = [
  [40, 800, "Calderyn Office Goods LLC"],
  [40, 786, "TRN: 100482736150003"],
  [400, 800, "TAX INVOICE"],
  [400, 780, "Invoice No: INV-2026-1050"],
  [400, 766, "Invoice Date: 04/11/2026"],
  [400, 752, "Due Date: 04/12/2026"],
  [40, 740, "Bill To:"],
  [40, 726, "Sablewick Hospitality LLC"],
  [40, 712, "TRN 100739215840003"],
  [40, 680, "Description"],
  [300, 680, "Qty"],
  [350, 680, "Rate"],
  [420, 680, "VAT"],
  [480, 680, "Amount"],
  [40, 664, "Linen napkins, white"],
  [300, 664, "12"],
  [350, 664, "86.40"],
  [420, 664, "5%"],
  [480, 664, "1,036.80"],
  [40, 650, "Table runners, charcoal"],
  [300, 650, "8"],
  [350, 650, "23.575"],
  [420, 650, "5%"],
  [480, 650, "188.60"],
  [380, 620, "Subtotal"],
  [480, 620, "1,225.40"],
  [380, 606, "VAT 5%"],
  [480, 606, "61.27"],
  [380, 592, "Total AED"],
  [480, 592, "1,286.67"],
];

await test("PDF: a complete tax invoice reads cleanly", async () => {
  const lines = await pdfLines(buildPdf(GOOD));
  const inv = extractInvoice(lines);
  assert.equal(inv.hasTitle, true);
  assert.equal(inv.supplierTrn, "100482736150003");
  assert.equal(inv.customerTrn, "100739215840003");
  assert.equal(inv.number, "INV-2026-1050");
  assert.equal(inv.date, "2026-11-04");
  assert.equal(inv.customer, "Sablewick Hospitality LLC");
  assert.equal(inv.subtotal?.toFixed(2), "1225.40");
  assert.equal(inv.vat?.toFixed(2), "61.27");
  assert.equal(inv.total?.toFixed(2), "1286.67");
  const result = checkPdfInvoices([{ name: "inv-1050.pdf", lines }]);
  assert.deepEqual(result.groups, []);
  assert.equal(result.readyFiles, 1);
});

await test("PDF: problems are found", async () => {
  const bad = GOOD.filter(([, , t]) => t !== "TAX INVOICE" && !t.startsWith("TRN 1007")).map(([x, y, t]): [number, number, string] =>
    t === "1,286.67" ? [x, y, "1,296.67"] : t.startsWith("TRN:") ? [x, y, "TRN: 10048273615"] : [x, y, t],
  );
  const lines = await pdfLines(buildPdf(bad));
  const result = checkPdfInvoices([
    { name: "bad.pdf", lines },
    { name: "copy.pdf", lines },
    { name: "scan.pdf", lines: null, error: "image-only" },
  ]);
  const found = new Set(result.groups.map((g) => g.rule));
  for (const rule of ["PDF-001", "PDF-003", "PDF-004", "PDF-005", "PDF-009", "PDF-011", "PDF-013"] as const) assert.ok(found.has(rule), rule);
  assert.ok(!found.has("PDF-012"), "VAT is still 5% of the subtotal");
  assert.equal(result.readyFiles, 0);
  assert.deepEqual(result.errorInvoicesByMonth, { "2026-11": 2, "": 1 });
});

await test("ZIP of PDFs opens", async () => {
  const pdf = new TextDecoder("latin1").decode(buildPdf(GOOD));
  const zip = await buildXlsx({ "invoices/inv-1050.pdf": pdf, "__MACOSX/._inv.pdf": "x" });
  const files = await unzipBytes(zip, (n) => n.endsWith(".pdf") && !n.startsWith("__MACOSX/"));
  assert.deepEqual([...files.keys()], ["invoices/inv-1050.pdf"]);
});

console.log(`e-invoicing checks: ${passed} passed`);
