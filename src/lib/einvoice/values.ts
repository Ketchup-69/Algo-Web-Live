/**
 * Value normalisation for the free invoice check (einvoice/SPEC.md §6, §14).
 * Pure functions, no DOM, so they run in the browser and in the Node test
 * script alike. Money is decimal.js throughout; never a float (einvoice
 * CLAUDE.md).
 */

import Decimal from "decimal.js";

export { Decimal };

/** A cell as read from the file, trimmed. Empty means blank. */
export const blank = (value: string | undefined) => value === undefined || value.trim() === "";

/**
 * An amount or quantity: "AED 1,200.50", "1200.5", "(150.00)", "150.00-",
 * "-150". Returns null when the cell holds something that is not a number.
 */
export function parseNumber(raw: string): Decimal | null {
  let text = raw.trim();
  if (text === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/[A-Za-z]{3}\s*/g, "").replace(/[\s,]/g, "");
  if (text.endsWith("-")) {
    negative = !negative;
    text = text.slice(0, -1);
  }
  if (text.startsWith("+")) text = text.slice(1);
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)) return null;
  const value = new Decimal(text);
  return negative ? value.negated() : value;
}

/** A VAT rate as a percentage: "5", "5%", "0.05" and "5.00" all give 5. */
export function parseRate(raw: string): Decimal | null {
  const value = parseNumber(raw.replace("%", ""));
  if (!value) return null;
  // A fraction ("0.05") rather than a percentage.
  if (value.gt(0) && value.lt(1)) return value.times(100);
  return value;
}

export type VatCategory = "standard" | "zero" | "exempt" | "out_of_scope";

/** "Standard rated", "SR", "S" and the like. Null when it is not recognised. */
export function parseCategory(raw: string): VatCategory | null {
  const key = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (["standard", "standardrated", "sr", "s", "std", "5", "5percent"].includes(key)) return "standard";
  if (["zero", "zerorated", "zr", "z", "0", "0percent"].includes(key)) return "zero";
  if (["exempt", "ex", "e", "exemptsupply"].includes(key)) return "exempt";
  if (["outofscope", "os", "o", "oos", "nonvat", "outside"].includes(key)) return "out_of_scope";
  return null;
}

export type DocType = "invoice" | "credit_note";

export function parseDocType(raw: string): DocType {
  const key = raw.toLowerCase().replace(/[^a-z]/g, "");
  return ["creditnote", "cn", "credit", "crn", "creditmemo", "taxcreditnote"].includes(key) ? "credit_note" : "invoice";
}

/** A TRN with every non-digit removed, and whether anything was removed. */
export function cleanTrn(raw: string): { digits: string; hadSymbols: boolean } {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  return { digits, hadSymbols: digits !== trimmed };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const fullYear = (year: number) => (year < 100 ? 2000 + year : year);

/**
 * An invoice date. Day first, as UAE invoices are written: "03/11/2026",
 * "3-11-2026", "03.11.2026", "2026-11-03", "3-Nov-26", "3 November 2026", and
 * spreadsheet date serials ("46329"). Null when unparseable or impossible
 * (31 February).
 */
export function parseDate(raw: string): string | null {
  const text = raw.trim();
  if (text === "") return null;

  // Spreadsheet serial: days since 30 Dec 1899.
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Math.floor(Number(text));
    if (serial < 20000 || serial > 80000) return null;
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return isoDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }

  // ISO, with an optional time after it.
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(text);
  if (match) return isoDate(Number(match[1]), Number(match[2]), Number(match[3]));

  match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?: .*)?$/.exec(text);
  if (match) return isoDate(fullYear(Number(match[3])), Number(match[2]), Number(match[1]));

  match = /^(\d{1,2})[\s-]([A-Za-z]{3,9})[\s,-]+(\d{2}|\d{4})$/.exec(text);
  if (match) {
    const month = MONTHS.indexOf(match[2].slice(0, 3).toLowerCase()) + 1;
    if (month === 0) return null;
    return isoDate(fullYear(Number(match[3])), month, Number(match[1]));
  }
  return null;
}
