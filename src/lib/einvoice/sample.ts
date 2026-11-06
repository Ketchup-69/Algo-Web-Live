/**
 * The sample file for the free check: an invented seller's October and
 * November 2026 sales, with a few common problems planted in it so the check
 * has something to find. Every name and TRN is invented (CLAUDE.md §1,
 * sample data). Amounts are computed here in decimals, then the planted
 * problems are applied, so every figure that is meant to add up does.
 */

import { Decimal } from "./values.ts";

const SELLER_TRN = "100482736150003";

type SampleLine = {
  no: string;
  date: string;
  type?: string;
  original?: string;
  customer: string;
  trn: string;
  address: string;
  item: string;
  qty: string;
  unit: string;
  rate: string;
  discount?: string;
  vatPct: string;
  /** Planted problems: a wrong figure written over the computed one. */
  amountOverride?: string;
  vatOverride?: string;
  currency?: string;
};

const LINES: SampleLine[] = [
  { no: "INV-2026-1041", date: "06/10/2026", customer: "Sablewick Hospitality LLC", trn: "100739215840003", address: "Office 1406, Marbrook Tower, Dubai", item: "Linen napkins, white (pack of 50)", qty: "12", unit: "PCK", rate: "86.40", vatPct: "5" },
  { no: "INV-2026-1041", date: "06/10/2026", customer: "Sablewick Hospitality LLC", trn: "100739215840003", address: "Office 1406, Marbrook Tower, Dubai", item: "Table runners, charcoal", qty: "30", unit: "PCE", rate: "23.75", discount: "35.60", vatPct: "5" },
  { no: "INV-2026-1042", date: "09/10/2026", customer: "Torvane Kitchen Supplies Trading", trn: "100 528 417 360 003", address: "Warehouse 7, Qetra Industrial Area, Sharjah", item: "Stainless prep trays, 1/2 size", qty: "18", unit: "PCE", rate: "41.15", vatPct: "5" },
  { no: "INV-2026-1043", date: "14/10/2026", customer: "Orlenna Events FZ-LLC", trn: "", address: "Unit 210, Halvane Business Park, Abu Dhabi", item: "Event setup service", qty: "1", unit: "SVC", rate: "4250.00", vatPct: "5" },
  { no: "INV-2026-1043", date: "14/10/2026", customer: "Orlenna Events FZ-LLC", trn: "", address: "Unit 210, Halvane Business Park, Abu Dhabi", item: "Chair covers, ivory", qty: "120", unit: "PCE", rate: "6.85", vatPct: "5", vatOverride: "42.10" },
  { no: "INV-2026-1045", date: "31/02/2026", customer: "Brisk Quay Cafe LLC", trn: "100615093472003", address: "Shop 3, Corniche Walk, Ajman", item: "Coffee cups, 8 oz (sleeve of 100)", qty: "25", unit: "PCK", rate: "18.90", vatPct: "5" },
  { no: "INV-2026-1046", date: "22/10/2026", customer: "Sablewick Hospitality LLC", trn: "100739215840003", address: "Office 1406, Marbrook Tower, Dubai", item: "Laundry bags, printed", qty: "200", unit: "PCE", rate: "3.35", vatPct: "5", amountOverride: "760.00" },
  { no: "INV-2026-1047", date: "29/10/2026", customer: "Kestrine Marine Services LLC", trn: "10048213", address: "Berth 4, Harbourline Road, Ras Al Khaimah", item: "Export of galley equipment", qty: "1", unit: "SET", rate: "9875.50", vatPct: "0" },
  { no: "INV-2026-1048", date: "03/11/2026", customer: "Orlenna Events FZ-LLC", trn: "100926384157003", address: "Unit 210, Halvane Business Park, Abu Dhabi", item: "Banquet table hire", qty: "16", unit: "DAY", rate: "112.25", vatPct: "5", currency: "USD" },
  { no: "CN-2026-0087", date: "04/11/2026", type: "Credit note", customer: "Torvane Kitchen Supplies Trading", trn: "100 528 417 360 003", address: "Warehouse 7, Qetra Industrial Area, Sharjah", item: "Return: prep trays, damaged", qty: "-2", unit: "PCE", rate: "41.15", vatPct: "5" },
  { no: "CN-2026-0088", date: "05/11/2026", type: "Credit note", original: "INV-2026-1046", customer: "Sablewick Hospitality LLC", trn: "100739215840003", address: "Office 1406, Marbrook Tower, Dubai", item: "Price adjustment: laundry bags", qty: "-200", unit: "PCE", rate: "0.15", vatPct: "5" },
];

const HEADERS = [
  "Invoice No",
  "Invoice Date",
  "Document Type",
  "Original Invoice",
  "Our TRN",
  "Customer",
  "Customer TRN",
  "Customer Address",
  "Description",
  "Qty",
  "Unit",
  "Rate",
  "Discount",
  "Amount",
  "VAT %",
  "VAT Amount",
  "Currency",
];

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function sampleRows(): string[][] {
  const rows = LINES.map((line) => {
    const net = new Decimal(line.qty).times(line.rate).minus(line.discount ?? "0").toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    // VAT follows the amount as written, as a spreadsheet formula would.
    const vat = new Decimal(line.amountOverride ?? net).times(line.vatPct).dividedBy(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    return [
      line.no,
      line.date,
      line.type ?? "Tax invoice",
      line.original ?? "",
      SELLER_TRN,
      line.customer,
      line.trn,
      line.address,
      line.item,
      line.qty,
      line.unit,
      line.rate,
      line.discount ?? "",
      line.amountOverride ?? net.toFixed(2),
      line.vatPct,
      line.vatOverride ?? vat.toFixed(2),
      line.currency ?? "AED",
    ];
  });
  return [HEADERS, ...rows];
}

export function sampleCsv(): string {
  return sampleRows()
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

export const SAMPLE_FILENAME = "sample-invoices-oct-nov-2026.csv";
