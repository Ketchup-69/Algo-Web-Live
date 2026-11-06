/**
 * The free invoice check: the deterministic rules from einvoice/SPEC.md §8.2,
 * run in the browser on a mapped file. Pure code, no AI, no network. The
 * plain-English text for each rule lives in src/content/einvoice.ts, keyed by
 * the rule id; the id itself is never shown to the visitor (§12).
 *
 * Differences from the full rule set, because the free check has no
 * customer record:
 * - The seller TRN can come from a box on the page instead of a column.
 * - Without a VAT category column, the category is read from the rate
 *   (5 is standard, 0 is zero rated).
 */

import { REQUIRED, type Field, type Mapping } from "./fields.ts";
import {
  Decimal,
  blank,
  cleanTrn,
  parseCategory,
  parseDate,
  parseDocType,
  parseNumber,
  parseRate,
  type DocType,
  type VatCategory,
} from "./values.ts";

export const RULE_IDS = [
  "UAE-F-001",
  "UAE-F-002",
  "UAE-L-001",
  "UAE-L-002",
  "UAE-L-003",
  "UAE-L-004",
  "UAE-L-005",
  "UAE-L-006",
  "UAE-L-007",
  "UAE-L-008",
  "UAE-L-009",
  "UAE-L-010",
  "UAE-L-011",
  "UAE-L-012",
  "UAE-L-013",
  "UAE-L-014",
  "UAE-L-015",
  "UAE-I-001",
  "UAE-I-002",
  "UAE-I-003",
  "UAE-I-004",
  "UAE-I-005",
  "UAE-I-006",
] as const;

export type RuleId = (typeof RULE_IDS)[number];
export type Severity = "error" | "warning" | "info";

export const SEVERITY: Record<RuleId, Severity> = {
  "UAE-F-001": "error",
  "UAE-F-002": "warning",
  "UAE-L-001": "error",
  "UAE-L-002": "error",
  "UAE-L-003": "warning",
  "UAE-L-004": "error",
  "UAE-L-005": "warning",
  "UAE-L-006": "warning",
  "UAE-L-007": "warning",
  "UAE-L-008": "error",
  "UAE-L-009": "error",
  "UAE-L-010": "error",
  "UAE-L-011": "error",
  "UAE-L-012": "error",
  "UAE-L-013": "warning",
  "UAE-L-014": "warning",
  "UAE-L-015": "error",
  "UAE-I-001": "error",
  "UAE-I-002": "error",
  "UAE-I-003": "error",
  "UAE-I-004": "warning",
  "UAE-I-005": "warning",
  "UAE-I-006": "info",
};

/** One group of the same problem: a rule, and for some rules a field. */
export type IssueGroup = {
  rule: RuleId;
  severity: Severity;
  field?: Field;
  /** How many lines, invoices or file-level findings. */
  count: number;
  /** Spreadsheet row numbers (or invoice numbers) to look at first. */
  examples: string[];
};

export type CheckResult = {
  lines: number;
  invoices: number;
  /** Lines with no error. Warnings do not count against a line. */
  cleanLines: number;
  /** Whole percent of lines with no error, rounded down. */
  readiness: number;
  groups: IssueGroup[];
  counts: Record<Severity, number>;
  /** Invoices with at least one error, by month of issue ("2026-10"); "" when the date cannot be read. */
  errorInvoicesByMonth: Record<string, number>;
};

const EXAMPLES = 8;
const ZERO = new Decimal(0);

type Line = {
  row: number;
  invoiceNumber: string;
  date: string | null;
  docType: DocType;
  buyer: string;
  sellerTrn: string;
  currency: string;
  originalRef: string;
  net: Decimal | null;
  vat: Decimal | null;
};

export function runCheck(
  rows: string[][],
  headerRow: number,
  mapping: Mapping,
  options: { sellerTrn?: string; today: string },
): CheckResult {
  const groups = new Map<string, IssueGroup>();
  const lineHasError = new Set<number>();

  const add = (rule: RuleId, example: string, field?: Field, lineRow?: number) => {
    const key = field ? `${rule}:${field}` : rule;
    let group = groups.get(key);
    if (!group) {
      group = { rule, severity: SEVERITY[rule], field, count: 0, examples: [] };
      groups.set(key, group);
    }
    group.count++;
    if (group.examples.length < EXAMPLES && !group.examples.includes(example)) group.examples.push(example);
    if (lineRow !== undefined && group.severity === "error") lineHasError.add(lineRow);
  };

  const sellerFromBox = options.sellerTrn?.trim() ?? "";
  const has = (field: Field) => mapping[field] !== null || (field === "seller_trn" && sellerFromBox !== "");

  // UAE-F-001: a required field with no column.
  for (const field of REQUIRED) if (!has(field)) add("UAE-F-001", field, field);

  const dataRows = rows.slice(headerRow + 1);
  const lines: Line[] = [];

  dataRows.forEach((cells, offset) => {
    const row = headerRow + offset + 2; // 1-based, after the header
    const example = String(row);
    const get = (field: Field) => {
      const index = mapping[field];
      return index === null ? "" : (cells[index] ?? "").trim();
    };

    // UAE-L-001: required and mapped, but empty on this line. Exempt and
    // out-of-scope lines carry no rate.
    const noRate = ["exempt", "out_of_scope"].includes(parseCategory(get("vat_category")) ?? "");
    for (const field of REQUIRED) {
      if (mapping[field] === null || (field === "vat_rate" && noRate)) continue;
      if (blank(get(field))) add("UAE-L-001", example, field, row);
    }

    // Dates.
    const rawDate = get("issue_date");
    const date = rawDate ? parseDate(rawDate) : null;
    if (rawDate && !date) add("UAE-L-002", example, "issue_date", row);
    if (date && date > options.today) add("UAE-L-003", example, "issue_date", row);

    // Seller TRN.
    const rawSeller = mapping.seller_trn !== null ? get("seller_trn") : sellerFromBox;
    const seller = cleanTrn(rawSeller);
    if (rawSeller) {
      if (seller.digits.length !== 15) add("UAE-L-004", example, "seller_trn", row);
      else {
        if (seller.hadSymbols) add("UAE-L-005", example, "seller_trn", row);
        if (!seller.digits.startsWith("100")) add("UAE-L-006", example, "seller_trn", row);
      }
    }

    // Buyer TRN.
    if (mapping.buyer_trn === null || blank(get("buyer_trn"))) add("UAE-L-007", example, "buyer_trn", row);
    else {
      const buyer = cleanTrn(get("buyer_trn"));
      if (buyer.digits.length !== 15) add("UAE-L-008", example, "buyer_trn", row);
      else {
        if (buyer.hadSymbols) add("UAE-L-005", example, "buyer_trn", row);
        if (!buyer.digits.startsWith("100")) add("UAE-L-006", example, "buyer_trn", row);
      }
    }

    // Numbers.
    const number = (field: Field) => {
      const raw = get(field);
      if (blank(raw)) return null;
      const value = field === "vat_rate" ? parseRate(raw) : parseNumber(raw);
      if (!value) add("UAE-L-009", example, field, row);
      return value;
    };
    const quantity = number("quantity");
    const price = number("unit_price");
    const discount = number("line_discount") ?? ZERO;
    const net = number("line_net_amount");
    const rate = number("vat_rate");
    const vat = number("vat_amount");
    const fx = number("fx_rate_to_aed");

    // UAE-L-010: net = quantity × price − discount, within max(0.05, 0.5%).
    if (quantity && price && net) {
      const expected = quantity.times(price).minus(discount);
      const tolerance = Decimal.max(new Decimal("0.05"), expected.abs().times("0.005"));
      if (net.minus(expected).abs().gt(tolerance)) add("UAE-L-010", example, "line_net_amount", row);
    }

    // UAE-L-011: the rate must suit the category.
    const rawCategory = get("vat_category");
    let category: VatCategory | null = rawCategory ? parseCategory(rawCategory) : null;
    if (!rawCategory && rate) category = rate.eq(5) ? "standard" : rate.eq(0) ? "zero" : null;
    if (rate || rawCategory) {
      const valid =
        (category === "standard" && rate?.eq(5)) ||
        (category === "zero" && rate?.eq(0)) ||
        ((category === "exempt" || category === "out_of_scope") && (!rate || rate.eq(0)));
      if (!valid) add("UAE-L-011", example, "vat_rate", row);
    }

    // UAE-L-012: VAT = net × rate, within 0.05.
    if (net && rate && vat && net.times(rate).dividedBy(100).minus(vat).abs().gt("0.05")) {
      add("UAE-L-012", example, "vat_amount", row);
    }

    // UAE-L-013: negative figures on something that is not a credit note.
    const docType = parseDocType(get("doc_type"));
    if (docType === "invoice" && [quantity, net, vat].some((v) => v?.isNegative() && !v.isZero())) {
      add("UAE-L-013", example, undefined, row);
    }

    // Currency.
    const currency = (get("currency") || "AED").toUpperCase();
    if (currency !== "AED") {
      add("UAE-L-014", example, "currency", row);
      if (!fx) add("UAE-L-015", example, "fx_rate_to_aed", row);
    }

    lines.push({
      row,
      invoiceNumber: get("invoice_number"),
      date,
      docType,
      buyer: get("buyer_name").toLowerCase(),
      sellerTrn: seller.digits,
      currency,
      originalRef: get("original_invoice_number"),
      net,
      vat,
    });
  });

  // UAE-F-002: more than one seller TRN in the file.
  const sellers = new Set(lines.map((l) => l.sellerTrn).filter(Boolean));
  if (sellers.size > 1) add("UAE-F-002", String(sellers.size));

  // Invoice-level checks, lines grouped by invoice number.
  const invoices = new Map<string, Line[]>();
  for (const line of lines) {
    if (!line.invoiceNumber) continue;
    const list = invoices.get(line.invoiceNumber) ?? [];
    list.push(line);
    invoices.set(line.invoiceNumber, list);
  }
  const markInvoice = (rule: RuleId, number: string, group: Line[]) => {
    add(rule, number);
    if (SEVERITY[rule] === "error") group.forEach((l) => lineHasError.add(l.row));
  };

  for (const [number, group] of invoices) {
    const distinct = (pick: (l: Line) => string) => new Set(group.map(pick).filter(Boolean)).size > 1;
    if (distinct((l) => l.date ?? "") || distinct((l) => l.buyer)) markInvoice("UAE-I-001", number, group);
    if (distinct((l) => l.currency) || distinct((l) => l.sellerTrn)) markInvoice("UAE-I-002", number, group);

    const credit = group.some((l) => l.docType === "credit_note");
    if (credit) {
      const ref = group.find((l) => l.originalRef)?.originalRef;
      if (!ref) markInvoice("UAE-I-003", number, group);
      else if (!invoices.has(ref)) markInvoice("UAE-I-004", number, group);
    }

    const total = group.reduce((sum, l) => sum.plus(l.net ?? ZERO).plus(l.vat ?? ZERO), ZERO);
    if (total.isZero() && group.some((l) => l.net)) markInvoice("UAE-I-005", number, group);
  }

  // UAE-I-006: gaps in a numbered sequence ("INV-1041", "INV-1043").
  const series = new Map<string, number[]>();
  for (const [number, group] of invoices) {
    if (group[0].docType !== "invoice") continue;
    const match = /^(.*?)(\d+)$/.exec(number);
    if (!match) continue;
    const list = series.get(match[1]) ?? [];
    list.push(Number(match[2]));
    series.set(match[1], list);
  }
  for (const [prefix, numbers] of series) {
    const sorted = [...new Set(numbers)].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i] - sorted[i - 1];
      // A jump of more than 50 is a new series, not a gap.
      if (gap > 1 && gap <= 50) add("UAE-I-006", `${prefix}${sorted[i - 1] + 1}`);
    }
  }

  const ordered = [...groups.values()].sort(
    (a, b) => ["error", "warning", "info"].indexOf(a.severity) - ["error", "warning", "info"].indexOf(b.severity) || b.count - a.count,
  );
  const counts = { error: 0, warning: 0, info: 0 };
  for (const group of ordered) counts[group.severity] += group.count;

  // A missing required column means no line is ready.
  const fileBlocked = ordered.some((g) => g.rule === "UAE-F-001");
  const cleanLines = fileBlocked ? 0 : lines.length - lineHasError.size;

  // Invoices with an error, by month: the basis of the penalty estimate.
  // A line with no invoice number counts as an invoice of its own.
  const errorInvoicesByMonth: Record<string, number> = {};
  const count = (date: string | null) => {
    const month = date ? date.slice(0, 7) : "";
    errorInvoicesByMonth[month] = (errorInvoicesByMonth[month] ?? 0) + 1;
  };
  for (const group of invoices.values()) {
    if (fileBlocked || group.some((l) => lineHasError.has(l.row))) count(group.find((l) => l.date)?.date ?? null);
  }
  for (const line of lines) if (!line.invoiceNumber && (fileBlocked || lineHasError.has(line.row))) count(line.date);

  return {
    errorInvoicesByMonth,
    lines: lines.length,
    invoices: invoices.size,
    cleanLines,
    readiness: lines.length === 0 ? 0 : Math.floor((cleanLines / lines.length) * 100),
    groups: ordered,
    counts,
  };
}
