/**
 * The free check for PDF invoices. A PDF is a picture of an invoice, not
 * data, so this reads the PDF's text and looks for what a UAE tax invoice
 * carries: the title, the supplier's TRN, number, date, customer, and a
 * subtotal, VAT and total that add up. Pure code, no AI, no network; the
 * text itself comes from pdf-text.ts in the browser.
 *
 * Text recognition on scanned PDFs is out of scope: a PDF with no text
 * layer is reported as image-only.
 */

import { Decimal, cleanTrn, parseDate, parseNumber } from "./values.ts";
import type { Severity } from "./check.ts";

/** One text item from a PDF page: its string and where it sits. */
export type TextItem = { str: string; x: number; y: number };

/**
 * Rebuilds reading lines from positioned text: items whose baselines are
 * within 3 points form a line, read left to right, top to bottom.
 */
export function groupLines(items: TextItem[]): string[] {
  const sorted = items.filter((i) => i.str.trim() !== "").sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: TextItem[][] = [];
  for (const item of sorted) {
    const line = lines.find((l) => Math.abs(l[0].y - item.y) < 3);
    if (line) line.push(item);
    else lines.push([item]);
  }
  return lines.map((line) =>
    line
      .sort((a, b) => a.x - b.x)
      .map((i) => i.str.trim())
      .join("  ")
      .trim(),
  );
}

export type PdfRuleId =
  | "PDF-001"
  | "PDF-002"
  | "PDF-003"
  | "PDF-004"
  | "PDF-005"
  | "PDF-006"
  | "PDF-007"
  | "PDF-008"
  | "PDF-009"
  | "PDF-010"
  | "PDF-011"
  | "PDF-012"
  | "PDF-013";

export const PDF_SEVERITY: Record<PdfRuleId, Severity> = {
  "PDF-001": "error", // no text layer
  "PDF-002": "error", // could not be opened
  "PDF-003": "warning", // no "Tax Invoice" title
  "PDF-004": "error", // no supplier TRN
  "PDF-005": "error", // a TRN that is not 15 digits
  "PDF-006": "error", // no invoice number
  "PDF-007": "error", // no invoice date
  "PDF-008": "warning", // no customer name
  "PDF-009": "warning", // no customer TRN
  "PDF-010": "error", // subtotal, VAT or total not found
  "PDF-011": "error", // subtotal + VAT is not the total
  "PDF-012": "warning", // VAT is not 5% of the subtotal
  "PDF-013": "error", // the same invoice number in two files
};

export type ExtractedInvoice = {
  docType: "invoice" | "credit_note";
  hasTitle: boolean;
  supplierTrn: string | null;
  customerTrn: string | null;
  /** TRN-like numbers next to a "TRN" label that are not 15 digits. */
  badTrns: string[];
  number: string | null;
  date: string | null;
  customer: string | null;
  subtotal: Decimal | null;
  vat: Decimal | null;
  total: Decimal | null;
};

const AMOUNT = /\(?-?(?:AED\s*)?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?\)?|\(?-?(?:AED\s*)?\d+(?:\.\d{1,2})?\)?/g;

/** The last amount on a line: totals sit at the right. */
const lastAmount = (line: string) => {
  const matches = [...line.matchAll(AMOUNT)].map((m) => m[0]).filter((m) => /\d/.test(m));
  for (let i = matches.length - 1; i >= 0; i--) {
    // Skip a bare "5" that is the VAT rate ("VAT 5%").
    if (new RegExp(`${matches[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*%`).test(line)) continue;
    const value = parseNumber(matches[i]);
    if (value) return value;
  }
  return null;
};

const findLine = (lines: string[], pattern: RegExp, avoid?: RegExp) =>
  lines.find((line) => pattern.test(line) && !(avoid && avoid.test(line)));

/**
 * The amount on the last line that matches and carries one. Summary figures
 * sit at the bottom; a table header with the same word has no amount.
 */
const findAmount = (lines: string[], pattern: RegExp, avoid?: RegExp) => {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!pattern.test(line) || (avoid && avoid.test(line))) continue;
    const value = lastAmount(line);
    if (value) return value;
  }
  return null;
};

export function extractInvoice(lines: string[]): ExtractedInvoice {
  const text = lines.join("\n");
  const docType = /credit\s+note/i.test(text) ? "credit_note" : "invoice";
  const hasTitle = /tax\s+(invoice|credit\s+note)/i.test(text);

  // TRNs: 15 digits, written with or without spaces or dashes, in reading order.
  const trns: string[] = [];
  for (const match of text.matchAll(/(?<![\d])(\d[\d -]{13,21}\d)(?![\d])/g)) {
    const { digits } = cleanTrn(match[1]);
    if (digits.length === 15 && !trns.includes(digits)) trns.push(digits);
  }
  const badTrns: string[] = [];
  for (const line of lines) {
    const match = /\bTRN\b[^\d]{0,12}([\d][\d -]*\d)/i.exec(line);
    if (match && cleanTrn(match[1]).digits.length !== 15) badTrns.push(match[1].trim());
  }

  // Customer: the line after a "Bill to" style label, or the rest of its line.
  const customerLabel = /^(bill(ed)?\s+to|customer(\s+name)?|buyer|sold\s+to|client)\b\s*:?\s*/i;
  let customer: string | null = null;
  let customerTrn: string | null = null;
  const customerIndex = lines.findIndex((line) => customerLabel.test(line));
  if (customerIndex !== -1) {
    const rest = lines[customerIndex].replace(customerLabel, "").trim();
    customer = rest !== "" ? rest : (lines[customerIndex + 1]?.trim() ?? null);
    // The customer's TRN is the first one in the few lines after the label.
    for (const line of lines.slice(customerIndex, customerIndex + 6)) {
      const match = /(\d[\d -]{13,21}\d)/.exec(line);
      const digits = match ? cleanTrn(match[1]).digits : "";
      if (digits.length === 15) {
        customerTrn = digits;
        break;
      }
    }
  }
  // The supplier's TRN is the first one that is not the customer's.
  const supplierTrn = trns.find((trn) => trn !== customerTrn) ?? null;

  const numberLine = findLine(lines, /(invoice|inv|credit\s+note|document)\s*(no\b|no\.|number|#)/i);
  const number = numberLine
    ? (/(?:no\b\.?|number|#)\s*[:.\-]?\s*([A-Za-z0-9][A-Za-z0-9\-/]*\d[A-Za-z0-9\-/]*)/i.exec(numberLine)?.[1] ?? null)
    : null;

  // Date: on an "Invoice date" or "Date" line first, else the first date anywhere.
  const dateToken = /(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}[\s-][A-Za-z]{3,9}[\s,-]+\d{2,4})/;
  const dateLine = findLine(lines, /(invoice|issue|document)?\s*date/i, /due/i);
  const dateRaw = (dateLine && dateToken.exec(dateLine)?.[1]) ?? dateToken.exec(lines.filter((l) => !/due/i.test(l)).join("\n"))?.[1];
  const date = dateRaw ? parseDate(dateRaw) : null;

  const subtotal = findAmount(lines, /(sub\s*-?\s*total|total\s+(excl|exclusive|before)|taxable\s+(amount|value)|net\s+amount|total\s+excluding)/i);
  const vat = findAmount(lines, /\b(vat|tax)\b/i, /(trn|registration|incl|invoice|sub\s*-?total|exclusive|before|excl|taxable)/i);
  const total = findAmount(
    lines,
    /(grand\s+total|total\s+(incl|inclusive|payable|due|amount)|amount\s+(due|payable)|^total\b|total\s+aed)/i,
    /(sub\s*-?\s*total|excl|before|vat\s+total|total\s+vat)/i,
  );

  return {
    docType,
    hasTitle,
    supplierTrn,
    customerTrn,
    badTrns,
    number,
    date,
    customer: customer && customer.length > 1 ? customer : null,
    subtotal,
    vat,
    total,
  };
}

/** A file after reading: its text lines, or why it could not be read. */
/** `scanned`: the text came from the scan reader, not the PDF's own text. */
export type PdfFile = { name: string; lines: string[] | null; error?: "image-only" | "unreadable"; scanned?: boolean };

export type PdfFileResult = {
  name: string;
  invoice: ExtractedInvoice | null;
  /** True when no error was found in this file. */
  ready: boolean;
  /** Read from a scan: the values may carry reading mistakes. */
  scanned: boolean;
};

export type PdfIssueGroup = { rule: PdfRuleId; severity: Severity; count: number; examples: string[] };

export type PdfCheckResult = {
  files: PdfFileResult[];
  readyFiles: number;
  groups: PdfIssueGroup[];
  counts: Record<Severity, number>;
  /** Files with at least one error, by month of the invoice date ("" when unknown). */
  errorInvoicesByMonth: Record<string, number>;
};

const EXAMPLES = 8;
const TOLERANCE = new Decimal("0.05");

export function checkPdfInvoices(files: PdfFile[]): PdfCheckResult {
  const groups = new Map<PdfRuleId, PdfIssueGroup>();
  const failed = new Set<string>();
  const add = (rule: PdfRuleId, file: string) => {
    let group = groups.get(rule);
    if (!group) {
      group = { rule, severity: PDF_SEVERITY[rule], count: 0, examples: [] };
      groups.set(rule, group);
    }
    group.count++;
    if (group.examples.length < EXAMPLES && !group.examples.includes(file)) group.examples.push(file);
    if (group.severity === "error") failed.add(file);
  };

  const results: PdfFileResult[] = files.map((file) => {
    if (!file.lines || file.error) {
      add(file.error === "image-only" ? "PDF-001" : "PDF-002", file.name);
      return { name: file.name, invoice: null, ready: false, scanned: false };
    }
    const inv = extractInvoice(file.lines);
    if (!inv.hasTitle) add("PDF-003", file.name);
    if (!inv.supplierTrn) add("PDF-004", file.name);
    if (inv.badTrns.length > 0) add("PDF-005", file.name);
    if (!inv.number) add("PDF-006", file.name);
    if (!inv.date) add("PDF-007", file.name);
    if (!inv.customer) add("PDF-008", file.name);
    if (!inv.customerTrn) add("PDF-009", file.name);
    if (!inv.subtotal || !inv.vat || !inv.total) add("PDF-010", file.name);
    else {
      if (inv.subtotal.plus(inv.vat).minus(inv.total).abs().gt(TOLERANCE)) add("PDF-011", file.name);
      if (inv.subtotal.times("0.05").minus(inv.vat).abs().gt(TOLERANCE)) add("PDF-012", file.name);
    }
    return { name: file.name, invoice: inv, ready: true, scanned: file.scanned === true };
  });

  // The same invoice number in more than one file.
  const seen = new Map<string, string>();
  for (const result of results) {
    const number = result.invoice?.number;
    if (!number) continue;
    const first = seen.get(number);
    if (first) add("PDF-013", result.name);
    else seen.set(number, result.name);
  }

  for (const result of results) if (failed.has(result.name)) result.ready = false;

  const order: Severity[] = ["error", "warning", "info"];
  const sorted = [...groups.values()].sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || b.count - a.count);
  const counts = { error: 0, warning: 0, info: 0 };
  for (const group of sorted) counts[group.severity] += group.count;

  const errorInvoicesByMonth: Record<string, number> = {};
  for (const result of results) {
    if (result.ready) continue;
    const month = result.invoice?.date?.slice(0, 7) ?? "";
    errorInvoicesByMonth[month] = (errorInvoicesByMonth[month] ?? 0) + 1;
  }

  return { files: results, readyFiles: results.filter((r) => r.ready).length, groups: sorted, counts, errorInvoicesByMonth };
}
