/**
 * The canonical invoice fields the free check maps a file onto
 * (einvoice/SPEC.md §6), and the header words that usually mean each one.
 * Labels shown to the visitor live in src/content/einvoice.ts.
 */

export const FIELDS = [
  "invoice_number",
  "issue_date",
  "doc_type",
  "original_invoice_number",
  "seller_trn",
  "buyer_name",
  "buyer_trn",
  "buyer_address",
  "line_description",
  "quantity",
  "unit_price",
  "line_discount",
  "line_net_amount",
  "vat_category",
  "vat_rate",
  "vat_amount",
  "currency",
  "fx_rate_to_aed",
] as const;

export type Field = (typeof FIELDS)[number];

/** Fields with no column are a file-level error (UAE-F-001). */
export const REQUIRED: readonly Field[] = [
  "invoice_number",
  "issue_date",
  "seller_trn",
  "buyer_name",
  "line_description",
  "quantity",
  "unit_price",
  "line_net_amount",
  "vat_rate",
  "vat_amount",
];

/** Header words, lower-case letters and digits only, most specific field first. */
const SYNONYMS: Record<Field, string[]> = {
  original_invoice_number: ["originalinvoice", "originalinvoiceno", "originalinvoicenumber", "againstinvoice", "refinvoice", "referenceinvoice", "originalinvoiceref"],
  invoice_number: ["invoiceno", "invoicenumber", "invno", "invoice", "invoiceref", "billno", "billnumber", "documentno", "docno", "documentnumber", "vchno", "voucherno", "number"],
  issue_date: ["invoicedate", "date", "issuedate", "invdate", "billdate", "documentdate", "docdate", "vchdate", "voucherdate"],
  doc_type: ["documenttype", "doctype", "type", "vouchertype", "vchtype", "invoicetype"],
  seller_trn: ["ourtrn", "sellertrn", "suppliertrn", "companytrn", "ourvatno", "sellervatnumber", "sellertaxid"],
  buyer_trn: ["customertrn", "buyertrn", "clienttrn", "partytrn", "customervatno", "customervatnumber", "buyervatnumber", "trn"],
  buyer_name: ["customer", "customername", "buyer", "buyername", "client", "clientname", "partyname", "party", "billto", "soldto"],
  buyer_address: ["customeraddress", "buyeraddress", "address", "billingaddress", "clientaddress"],
  line_description: ["description", "item", "itemname", "itemdescription", "product", "productname", "particulars", "details", "service"],
  quantity: ["qty", "quantity", "units"],
  unit_price: ["rate", "unitprice", "price", "unitrate", "priceexclvat", "unitcost"],
  line_discount: ["discount", "linediscount", "disc", "discountamount"],
  line_net_amount: ["amount", "netamount", "lineamount", "amountexclvat", "taxableamount", "taxablevalue", "linetotal", "net", "subtotal"],
  vat_category: ["vatcategory", "taxcategory", "vattype", "taxcode", "vatcode", "taxtype"],
  vat_rate: ["vat", "vatrate", "vatpercent", "taxrate", "vatpct", "taxpercent"],
  vat_amount: ["vatamount", "taxamount", "vatamt", "vatvalue", "tax"],
  currency: ["currency", "curr", "ccy", "currencycode"],
  fx_rate_to_aed: ["exchangerate", "fxrate", "ratetoaed", "conversionrate", "exrate"],
};

export const normaliseHeader = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/g, "");

const matchesAny = (header: string) => Object.values(SYNONYMS).some((words) => words.includes(normaliseHeader(header)));

/** The header row: of the first 20 rows, the one with most recognised headers. */
export function detectHeaderRow(rows: string[][]): number {
  let best = 0;
  let bestScore = -1;
  rows.slice(0, 20).forEach((row, index) => {
    const score = row.filter((cell) => cell.trim() !== "" && matchesAny(cell)).length;
    if (score > bestScore) {
      best = index;
      bestScore = score;
    }
  });
  return best;
}

export type Mapping = Record<Field, number | null>;

/** A first mapping from header words. Each column is used once. */
export function proposeMapping(headers: string[]): Mapping {
  const mapping = Object.fromEntries(FIELDS.map((f) => [f, null])) as Mapping;
  const used = new Set<number>();
  const normalised = headers.map(normaliseHeader);
  for (const field of Object.keys(SYNONYMS) as Field[]) {
    for (const word of SYNONYMS[field]) {
      const index = normalised.findIndex((h, i) => h === word && !used.has(i));
      if (index !== -1) {
        mapping[field] = index;
        used.add(index);
        break;
      }
    }
  }
  return mapping;
}
