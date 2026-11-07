/**
 * /einvoice and its pages: the e-invoicing readiness service
 * (einvoice/SPEC.md §3A). Every string on these pages lives here (§6).
 *
 * No vendor names: say "accounting software" or "spreadsheets", never a
 * product (CLAUDE.md §2). No pricing, no performance claims.
 *
 * The regulatory dates and penalty amounts in `readinessRules` come from the
 * Ministry of Finance and Cabinet decisions published in 2025. They are
 * marked placeholder until the owner checks them against the official texts.
 */

import type { Field } from "@/lib/einvoice/fields";
import type { RuleId } from "@/lib/einvoice/check";
import type { PdfRuleId } from "@/lib/einvoice/pdf-check";
import type { ActionId, Answers, Group, ReadinessRules } from "@/lib/einvoice/readiness";
import type { ClosingCopy, HeroCopy, Item, PageMeta, Related, SectionCopy } from "./types";
import { contactEmbed } from "./contact";
import { longDate } from "@/lib/einvoice/format";
import { routes } from "./site";

/* ------------------------------------------------------------------ */
/* /einvoice                                                           */
/* ------------------------------------------------------------------ */

/*
 * Titles are absolute (no site suffix), keyword first and under 60
 * characters; descriptions under 160. Words people search for: UAE
 * e-invoicing, deadline, penalties, Accredited Service Provider, TRN, VAT,
 * tax invoice, PDF.
 */

export const einvoiceMeta: PageMeta = {
  title: "AlgoInvoice: UAE E-Invoicing Readiness for SMEs | Algomotive",
  description:
    "Get ready for UAE e-invoicing: deadlines, penalties and a free invoice check. We clean and map your invoice data for your Accredited Service Provider.",
};

export const einvoiceHero: HeroCopy = {
  heading: "We get UAE SMEs e-invoicing ready.",
  lede: "E-invoicing in the UAE moves invoices into a structured format, sent through an Accredited Service Provider. Most of the work is getting your invoice data clean and complete. We do that work with you, and check it before it goes anywhere.",
  primary: { label: "Check your readiness", href: routes.einvoiceReadiness },
  secondary: { label: "Run a free invoice check", href: routes.einvoiceFreeCheck },
};

export const einvoiceSteps: SectionCopy & { items: Item[] } = {
  id: "how-it-works",
  heading: "From the invoices you have today to data your provider accepts.",
  items: [
    {
      title: "Check",
      icon: "checklist",
      body: "Send us an export of your invoices from spreadsheets or accounting software. We map your columns and check every line against the e-invoicing data rules.",
    },
    {
      title: "Clean",
      icon: "tune",
      body: "Each problem comes back in plain English with a suggested fix. A person approves every change to an amount, a VAT rate or a TRN, and your original file is never changed.",
    },
    {
      title: "Hand over",
      icon: "send",
      body: "You receive a cleaned, validated dataset and a short report, ready to load into the Accredited Service Provider you choose.",
    },
  ],
};

export const einvoiceAudience: SectionCopy & { items: Item[] } = {
  heading: "For businesses whose invoices were never built for a machine to read.",
  items: [
    {
      title: "Invoices made in spreadsheets",
      body: "Every month a little different: columns move, dates change format, TRNs are typed with spaces.",
    },
    {
      title: "Accounting software exports",
      body: "The data is there, but fields are missing, free text sits where codes should be, and credit notes do not point to their invoices.",
    },
    {
      title: "A go-live date coming up",
      body: "You know the deadline. You want to know how far your data is from ready, and what to fix first.",
    },
  ],
};

export const einvoiceScope =
  "We are not an Accredited Service Provider. We never send invoices to the e-invoicing network or to the Federal Tax Authority: we prepare your data for the provider you choose.";

export const einvoiceTools: SectionCopy & { items: Related[] } = {
  heading: "Two free tools, both running in your browser.",
  items: [
    {
      title: "Readiness check",
      body: "Six questions. Your deadlines, what to do next, and the penalties that apply if you are late.",
      link: { label: "Check your readiness", href: routes.einvoiceReadiness },
    },
    {
      title: "Free invoice check",
      body: "Open a file of your sales invoices and see which lines are ready. The file never leaves your device.",
      link: { label: "Run a free invoice check", href: routes.einvoiceFreeCheck },
    },
    {
      title: "Spreadsheet invoices",
      body: "What has to change when your invoices live in spreadsheets, and where to start.",
      link: { label: "Read the guide", href: "/einvoice/guides/spreadsheet-invoices/" },
    },
  ],
};

export const callback: SectionCopy & { privacy: string } = {
  id: "callback",
  heading: "Talk to us about your invoices.",
  intro: "Leave your details and we will call you back. Please do not put invoice data in the form.",
  privacy: "Privacy notice",
};

/**
 * The callback form. A separate e-invoicing form in the CRM, so these leads
 * are told apart from general enquiries (einvoice/SPEC.md §3A).
 */
export const callbackEmbed = {
  ...contactEmbed,
  // PLACEHOLDER: the e-invoicing callback form's ID from the CRM. Until then the general contact form stands in.
  formId: contactEmbed.formId,
} as const;

export const einvoiceClosing: ClosingCopy = {
  heading: "Find out where your invoice data stands.",
  primary: { label: "Run a free invoice check", href: routes.einvoiceFreeCheck },
};

/** Schema.org description of the service (einvoice/SPEC.md §3A, SEO). */
export const einvoiceService = {
  serviceType: "E-invoicing data preparation",
  areaServed: "AE",
};

/* ------------------------------------------------------------------ */
/* /einvoice/readiness                                                  */
/* ------------------------------------------------------------------ */

export const readinessMeta: PageMeta = {
  title: "UAE E-Invoicing Deadline and Penalty Checker | Algomotive",
  description:
    "When must your business start UAE e-invoicing? Six questions show your deadlines, the penalties for being late and what to do next. Free, no sign-up.",
};

export const readinessHero = {
  heading: "Check your e-invoicing readiness.",
  lede: "Answer six questions to see your deadlines, what to do next, and the penalties that can apply if you are not ready. Nothing you enter leaves this page.",
};

/**
 * The deadlines and penalties. Sources: Ministerial Decisions No. 243 and 244
 * of 2025 (scope and timeline) and Cabinet Decision No. 106 of 2025
 * (penalties).
 */
// PLACEHOLDER: owner to check every date and amount against the official texts before launch.
export const readinessRules: ReadinessRules & { placeholder: true } = {
  placeholder: true,
  deadlines: {
    large: { aspBy: "2026-07-31", liveFrom: "2027-01-01" },
    other: { aspBy: "2027-03-31", liveFrom: "2027-07-01" },
    government: { aspBy: "2027-03-31", liveFrom: "2027-10-01" },
  },
  perMonthNoSystem: 5000,
  perInvoice: 100,
  perInvoiceMonthlyCap: 5000,
};

/**
 * Questions people search for, answered on /einvoice and marked up as an
 * FAQPage. Dates and amounts come from `readinessRules`, so the answers and
 * the readiness check never disagree.
 */
const d = readinessRules.deadlines;
const aed = (n: number) => `AED ${n.toLocaleString("en-GB")}`;
export const einvoiceFaq: SectionCopy & { items: { question: string; answer: string }[] } = {
  id: "faq",
  heading: "UAE e-invoicing: common questions.",
  items: [
    {
      question: "When does e-invoicing start in the UAE?",
      answer: `Businesses with annual revenue of AED 50 million or more must issue e-invoices from ${longDate(d.large.liveFrom)}, with an Accredited Service Provider appointed by ${longDate(d.large.aspBy)}. Businesses under AED 50 million follow from ${longDate(d.other.liveFrom)} (provider by ${longDate(d.other.aspBy)}), and government entities from ${longDate(d.government.liveFrom)} (provider by ${longDate(d.government.aspBy)}).`,
    },
    {
      question: "Who has to use e-invoicing?",
      answer:
        "Businesses in the UAE that invoice other businesses or government. Sales only to consumers are not in the first phase.",
    },
    {
      question: "What are the penalties for not being ready?",
      answer: `Up to ${aed(readinessRules.perMonthNoSystem)} for each month without an e-invoicing system once it is required, and ${aed(readinessRules.perInvoice)} for each invoice not issued electronically, up to ${aed(readinessRules.perInvoiceMonthlyCap)} a month.`,
    },
    {
      question: "What is an Accredited Service Provider?",
      answer:
        "A provider approved by the Ministry of Finance to exchange e-invoices on your behalf. You appoint one. We are not one: we prepare your invoice data for the provider you choose.",
    },
    {
      question: "Can I keep making invoices in spreadsheets?",
      answer:
        "For now, yes, but every invoice has to reach your provider as structured data. Every field the format needs has to be in your sheet, filled in the same way on every row.",
    },
    {
      question: "Can I check my PDF invoices?",
      answer:
        "Yes. The free invoice check reads PDF invoices, several at once or in a ZIP, and looks for the tax invoice essentials: the title, TRNs, invoice number, date, customer, and a subtotal, VAT and total that add up.",
    },
    {
      question: "Is my invoice data uploaded when I use the free check?",
      answer:
        "Not unless you choose. The check runs in your browser: your files are not uploaded or stored, and they are cleared from the page once checked. The one exception is a scanned PDF, which has no text to read. If you tick “Also read scanned PDFs”, the pages of those PDFs, and nothing else, are sent to an AI service that reads their text.",
    },
  ],
};

type Choice<K extends keyof Answers> = { value: Answers[K]; label: string };

export const readinessForm = {
  legend: "About your business",
  questions: {
    entity: {
      label: "What kind of organisation are you?",
      options: [
        { value: "business", label: "A business" },
        { value: "government", label: "A government entity" },
      ] satisfies Choice<"entity">[],
    },
    revenue: {
      label: "What is your annual revenue?",
      hint: "Not needed for government entities.",
      options: [
        { value: "under_50m", label: "Under AED 50 million" },
        { value: "50m_plus", label: "AED 50 million or more" },
      ] satisfies Choice<"revenue">[],
    },
    sells: {
      label: "Who do you invoice?",
      options: [
        { value: "b2b", label: "Businesses or government" },
        { value: "both", label: "Businesses and consumers" },
        { value: "b2c_only", label: "Consumers only" },
      ] satisfies Choice<"sells">[],
    },
    asp: {
      label: "Have you appointed an Accredited Service Provider?",
      options: [
        { value: "appointed", label: "Yes" },
        { value: "choosing", label: "We are choosing one" },
        { value: "not_started", label: "Not yet" },
      ] satisfies Choice<"asp">[],
    },
    invoicing: {
      label: "How do you make invoices today?",
      options: [
        { value: "spreadsheets", label: "In spreadsheets" },
        { value: "software", label: "In accounting software" },
        { value: "erp", label: "In an ERP" },
      ] satisfies Choice<"invoicing">[],
    },
    monthlyInvoices: {
      label: "How many invoices and credit notes do you issue in a typical month?",
      hint: "A rough number is fine.",
    },
  },
  submit: "See my result",
  invalidCount: "Enter a whole number, 0 or more.",
};

export const readinessResult = {
  heading: "Your result",
  groups: {
    large: "Businesses with annual revenue of AED 50 million or more",
    other: "Businesses with annual revenue under AED 50 million",
    government: "Government entities",
  } satisfies Record<Group, string>,
  groupLabel: "Your group",
  aspByLabel: "Appoint a provider by",
  liveFromLabel: "E-invoicing required from",
  passed: "Passed",
  /** `{days}` becomes the number of days. */
  daysLeft: "{days} days from today",
  live: "In force",
  outOfScope:
    "Sales to consumers only are not in the first phase of UAE e-invoicing. The dates below apply once your business invoices other businesses or government.",
  actionsHeading: "What to do next",
  /** `{date}` becomes the deadline. */
  actions: {
    appoint_asp_now: "Appoint an Accredited Service Provider now. The date for appointing one in your group has passed.",
    appoint_asp: "Appoint an Accredited Service Provider before {date}.",
    confirm_asp_format: "Ask your provider which import format they accept, so your data is prepared in that shape.",
    check_data: "Check your invoice data for missing TRNs, dates that cannot be read and VAT that does not add up.",
    collect_buyer_trns: "Collect a valid 15-digit TRN for every business customer.",
    spreadsheet_template: "Move to one invoice template, with one row per invoice line and the same columns every time.",
    software_export: "Check what your accounting software can export, and that it holds every field e-invoicing needs.",
    erp_mapping: "Map your ERP's invoice fields to the e-invoicing data format, and plan how invoices will reach your provider.",
    credit_notes: "Make sure every credit note names the invoice it corrects.",
    owner_and_approvals: "Name one person who owns e-invoicing and approves changes to invoice data.",
    watch_b2c: "Keep your invoice data clean, and watch for announcements on later phases.",
  } satisfies Record<ActionId, string>,
  checkDataLink: { label: "Run the free invoice check", href: routes.einvoiceFreeCheck },
  penaltyHeading: "If you are not ready in time",
  penaltyIntro: "These penalties can apply once e-invoicing is required for you:",
  penaltySystem: "No e-invoicing system in place",
  penaltySystemAmount: "AED {amount} a month",
  penaltyInvoices: "Invoices not issued electronically",
  penaltyInvoicesAmount: "AED {each} each, up to AED {cap} a month",
  /** `{count}` and `{total}` are filled in. */
  penaltyEstimate: "At {count} invoices a month, that is up to AED {total} a month.",
  source:
    "Based on the Ministry of Finance and Cabinet decisions published in 2025. Rules can change: check the current position with your tax adviser before you act. This is not tax advice.",
  helpHeading: "Want help with these steps?",
  helpBody: "Tell us where you are, and we will call you back.",
  helpCta: { label: "Ask for a call back", href: "#callback" },
  again: "Change my answers",
};

/* ------------------------------------------------------------------ */
/* /einvoice/free-check                                                 */
/* ------------------------------------------------------------------ */

export const freeCheckMeta: PageMeta = {
  title: "Free UAE E-Invoice Data Checker for PDF and CSV | Algomotive",
  description:
    "Check your invoices for UAE e-invoicing: TRNs, VAT, dates and totals in PDFs, ZIPs, CSV or XLSX. It runs in your browser; scans are read only if you choose.",
};

export const freeCheckHero = {
  heading: "Check your invoice data for free.",
  lede: "Open a CSV or XLSX file of your sales invoices, or the invoices themselves as PDFs: several at once, or in a ZIP. The check runs in your browser. Files are not uploaded or stored, and they are cleared from the page once checked. Scanned PDFs are the one exception: if you choose, their pages are sent to an AI service that reads the text.",
};

export const fieldLabels: Record<Field, string> = {
  invoice_number: "Invoice number",
  issue_date: "Invoice date",
  doc_type: "Document type",
  original_invoice_number: "Original invoice (credit notes)",
  seller_trn: "Your TRN",
  buyer_name: "Customer name",
  buyer_trn: "Customer TRN",
  buyer_address: "Customer address",
  line_description: "Item description",
  quantity: "Quantity",
  unit_price: "Unit price excl. VAT",
  line_discount: "Line discount",
  line_net_amount: "Line amount excl. VAT",
  vat_category: "VAT category",
  vat_rate: "VAT rate %",
  vat_amount: "VAT amount",
  currency: "Currency",
  fx_rate_to_aed: "Exchange rate to AED",
};

export const freeCheckTool = {
  fileLabel: "Choose files",
  dropTitle: "Drop your files here",
  dropOr: "or",
  /** Shown while files are dragged over the drop area. */
  dropActive: "Drop to check them",
  fileHints: [
    "One spreadsheet: CSV or XLSX",
    "Or PDF invoices: several at once, or in ZIP files",
    "Up to 100 MB per file, 200 PDFs at a time",
  ],
  sampleButton: "Try it with a sample file",
  sampleDownload: "Download the sample file",
  reading: "Reading the file.",
  errors: {
    "too-large": "This file is larger than 100 MB. Split it by month and check each part.",
    unsupported: "Choose a .csv or .xlsx file. For an older .xls file, save it as .xlsx first.",
    unreadable: "We could not read this file. Save it again as .csv or .xlsx and try once more.",
    empty: "This file has no rows to check.",
    mixed: "Check a spreadsheet and PDFs separately: choose one spreadsheet, or PDFs and ZIPs.",
    "too-many": "That is more than 200 PDFs. Check them in smaller batches.",
    "zip-too-large": "This ZIP is larger than 100 MB. Split it into smaller ZIPs.",
    "zip-unreadable": "We could not open this ZIP. If it has a password, zip the PDFs again without one.",
    "no-pdfs": "We found no PDF files to check.",
  },
  /** `{done}`, `{total}` are filled in. */
  readingPdfs: "Reading {done} of {total} PDFs.",
  /** Shown while a spreadsheet or ZIP is opened. `{name}` is filled in. */
  opening: "Opening {name}.",
  /** The progress bar's name for screen readers. Nothing is uploaded: the files are read on this device. */
  progressLabel: "Reading your files on this device",
  /** `{name}`, `{rows}` are filled in. */
  loaded: "{name}: {rows} rows.",
  mappingHeading: "Check the columns",
  mappingIntro: "We matched your columns to the e-invoicing fields. Change any that are wrong, then run the check.",
  headerRowLabel: "Header row",
  headerRowHint: "The row that holds your column names.",
  sellerTrnLabel: "Your company's TRN",
  sellerTrnHint: "Only needed if your file has no column for it. It stays on this page.",
  fieldColumn: "Field",
  fileColumn: "Column in your file",
  firstValueColumn: "First value",
  required: "Required",
  notInFile: "Not in the file",
  run: "Run the check",
  resultsHeading: "Your results",
  /** `{percent}` is filled in. */
  readiness: "{percent}% of lines are ready",
  /** `{lines}`, `{invoices}`, `{clean}` are filled in. */
  summary: "{clean} of {lines} lines, in {invoices} invoices, have no errors.",
  severity: { error: "Must fix", warning: "Should fix", info: "Worth checking" },
  countLabels: { error: "Errors", warning: "Warnings", info: "Notes" },
  /** `{count}` is filled in. */
  foundLines: "{count} lines",
  foundLine: "1 line",
  foundInvoices: "{count} invoices",
  foundInvoice: "1 invoice",
  /** In the column list, for a column with no name in the header row. */
  unnamedColumn: "(no name)",
  foundFile: "Whole file",
  rowsLabel: "Rows",
  invoicesLabel: "Invoices",
  noIssues: "No problems found. Every line passed the checks.",
  disclaimer:
    "This check covers common data problems. It is not tax advice, and it does not confirm that your invoices meet every e-invoicing requirement.",
  again: "Check another file",
  privacyNote: "Files stay on this device. Nothing is uploaded unless you tick the option below.",
  readScansLabel: "Also read scanned PDFs",
  readScansHint:
    "A scanned PDF is a picture of an invoice, with no text to check. Tick this to send the pages of those PDFs, and only those, to an AI service that reads their text. We do not keep them.",
  privacyLink: "Privacy notice",
};

/**
 * Under the findings when invoices have errors: what that could cost after
 * go-live. Amounts are filled in from `readinessRules`; the estimate is
 * invoices with errors per month × the per-invoice penalty, capped per month.
 */
export const costNote = {
  heading: "What this could cost",
  /** `{each}`, `{cap}` are filled in. */
  body: "Invoices with errors like these are likely to be rejected by your provider. After your go-live date, an invoice not issued electronically can carry a penalty of AED {each}, up to AED {cap} a month.",
  /** `{count}` is filled in. */
  count: "In this file, {count} invoices have errors.",
  countOne: "In this file, 1 invoice has errors.",
  /** `{amount}` is filled in. */
  estimate: "At this rate, that is up to AED {amount} a month.",
  note: "An estimate from the published penalty amounts, not tax advice. Check the current rules with your tax adviser.",
  link: { label: "See your deadlines", href: routes.einvoiceReadiness },
};

/** The PDF check's results. */
export const pdfResults = {
  /** `{ready}`, `{total}` are filled in. */
  readyLine: "{ready} of {total} PDFs carry every detail we look for",
  cleared: "The files have been read and cleared from this page.",
  foundFiles: "{count} files",
  foundFile: "1 file",
  filesLabel: "Files",
  tableCaption: "What we read from each PDF",
  columns: { file: "File", number: "Invoice number", date: "Date", supplierTrn: "Your TRN", total: "Total", status: "Status" },
  status: { ready: "Ready", work: "Needs work", unreadable: "Not readable" },
  /** Beside the status of a PDF whose text came from a scan. */
  fromScan: "Read from scan",
  /** Under the table when any PDF was read from a scan. */
  scanNote:
    "PDFs marked “Read from scan” were read from an image by AI. Reading mistakes are possible, especially in numbers: compare those values with the PDF.",
  notFound: "Not found",
  note: "A PDF shows an invoice to a person. Under e-invoicing, the same details go to your provider as structured data from your invoicing system, so whatever this check finds missing in your PDFs is missing there too.",
  disclaimer:
    "We read PDFs by their text and labels, so an unusual layout can hide a detail that is there. Look at each finding against the PDF. This is not tax advice.",
};

/** Per PDF rule: what is wrong and how to fix it. */
export const pdfRuleCopy: Record<PdfRuleId, { title: string; fix: string }> = {
  "PDF-001": {
    title: "Scanned or image-only PDF",
    fix: "There is no text in this PDF to read. Tick “Also read scanned PDFs” and check it again to have its pages read, or use the PDF saved from your invoicing system, which normally carries text.",
  },
  "PDF-002": {
    title: "PDF could not be opened",
    fix: "It may be damaged, password-protected or larger than 100 MB. Save it again without a password and try once more.",
  },
  "PDF-003": {
    title: "No “Tax Invoice” title",
    fix: "A UAE tax invoice is titled “Tax Invoice”, and a credit note “Tax Credit Note”.",
  },
  "PDF-004": { title: "No supplier TRN found", fix: "Your 15-digit TRN has to appear on every tax invoice." },
  "PDF-005": { title: "A TRN that is not 15 digits", fix: "Check the number next to “TRN”: a UAE TRN has 15 digits." },
  "PDF-006": { title: "No invoice number found", fix: "Label the number clearly, for example “Invoice No: INV-1050”." },
  "PDF-007": { title: "No invoice date found", fix: "Show the date of issue, for example “Invoice Date: 04/11/2026”." },
  "PDF-008": { title: "No customer name found", fix: "Show the customer under a label such as “Bill To”." },
  "PDF-009": {
    title: "No customer TRN found",
    fix: "Business customers registered for VAT need their TRN on the invoice.",
  },
  "PDF-010": {
    title: "Subtotal, VAT or total not found",
    fix: "Show the amount before VAT, the VAT and the total, each on its own labelled line.",
  },
  "PDF-011": { title: "Subtotal plus VAT does not equal the total", fix: "The total should be the subtotal plus VAT. Check the figures." },
  "PDF-012": {
    title: "VAT is not 5% of the subtotal",
    fix: "Expected if some lines are zero-rated or exempt. If not, recalculate the VAT.",
  },
  "PDF-013": {
    title: "The same invoice number in more than one file",
    fix: "Every invoice needs its own number. Look for duplicates or copies.",
  },
};

/** Per rule: what is wrong and how to fix it. `{field}` becomes the field's label. */
export const ruleCopy: Record<RuleId, { title: string; fix: string }> = {
  "UAE-F-001": {
    title: "No column for {field}",
    fix: "Choose the column that holds it above. If your file does not have it, it has to be added before you go live.",
  },
  "UAE-F-002": {
    title: "More than one seller TRN in the file",
    fix: "An e-invoice carries one seller. If the file covers several companies, check each company's invoices on their own.",
  },
  "UAE-L-001": { title: "{field} is empty", fix: "Fill it in on these rows." },
  "UAE-L-002": {
    title: "Invoice date cannot be read or does not exist",
    fix: "Write dates as day/month/year, for example 03/11/2026, and look for impossible dates such as 31/02.",
  },
  "UAE-L-003": { title: "Invoice date is in the future", fix: "Check the year, and the order of day and month." },
  "UAE-L-004": {
    title: "Your TRN is not 15 digits",
    fix: "A UAE TRN has 15 digits. Check it against your VAT registration certificate.",
  },
  "UAE-L-005": {
    title: "{field} contains spaces or symbols",
    fix: "Remove them so the TRN is 15 digits only. This can be fixed for all rows at once.",
  },
  "UAE-L-006": {
    title: "{field} does not start with 100",
    fix: "UAE TRNs normally start with 100. Look for a typing error.",
  },
  "UAE-L-007": {
    title: "Customer TRN is missing",
    fix: "Business customers registered for VAT need their TRN on the invoice. Ask them for it, or look at other invoices to the same customer.",
  },
  "UAE-L-008": { title: "Customer TRN is not 15 digits", fix: "Check the number with the customer." },
  "UAE-L-009": { title: "{field} is not a number", fix: "Leave only the figure in the cell: no words or notes." },
  "UAE-L-010": {
    title: "Line amount does not equal quantity × price − discount",
    fix: "Recalculate the line amount, or correct the quantity, price or discount.",
  },
  "UAE-L-011": {
    title: "VAT rate does not suit the VAT category",
    fix: "Standard-rated lines use 5%, zero-rated lines 0%. Exempt and out-of-scope lines carry no rate.",
  },
  "UAE-L-012": {
    title: "VAT amount does not equal line amount × VAT rate",
    fix: "Recalculate the VAT on these lines.",
  },
  "UAE-L-013": {
    title: "Negative figures on an invoice",
    fix: "Negative amounts belong on a credit note. Mark the document as a credit note, or correct the sign.",
  },
  "UAE-L-014": { title: "Currency is not AED", fix: "Foreign-currency invoices need an exchange rate to AED." },
  "UAE-L-015": { title: "Foreign currency with no exchange rate", fix: "Add the exchange rate to AED on these lines." },
  "UAE-I-001": {
    title: "One invoice number used with different dates or customers",
    fix: "Every invoice needs its own number. Renumber the duplicates.",
  },
  "UAE-I-002": {
    title: "Lines of one invoice disagree on currency or seller",
    fix: "Every line of an invoice shares one currency and one seller.",
  },
  "UAE-I-003": {
    title: "Credit note does not name the invoice it corrects",
    fix: "Add the original invoice number to each credit note.",
  },
  "UAE-I-004": {
    title: "Credit note names an invoice that is not in this file",
    fix: "Check the number, or include that invoice when you check the file.",
  },
  "UAE-I-005": { title: "Invoice totals zero", fix: "Check whether the invoice was cancelled or is missing its lines." },
  "UAE-I-006": {
    title: "Gap in invoice numbers",
    fix: "A gap is not always a problem, but you should be able to explain each one, a cancelled invoice for example.",
  },
};

/* ------------------------------------------------------------------ */
/* Guides                                                               */
/* ------------------------------------------------------------------ */

export type GuideSection = { heading: string; paragraphs: string[]; list?: string[] };

export type Guide = {
  slug: string;
  /** The guide's short name in the breadcrumb. */
  crumb: string;
  meta: PageMeta;
  title: string;
  lede: string;
  /** ISO date. */
  published: string;
  sections: GuideSection[];
};

/** The breadcrumb above the heading on every page under /einvoice. */
export const breadcrumb = {
  label: "Breadcrumb",
  home: { label: "Home", href: routes.home },
  section: { label: "E-invoicing", href: routes.einvoice },
  readiness: "Readiness check",
  freeCheck: "Free invoice check",
};

export const guides: Guide[] = [
  {
    slug: "spreadsheet-invoices",
    crumb: "Spreadsheet invoices",
    meta: {
      title: "UAE E-Invoicing with Spreadsheet Invoices | Algomotive",
      description:
        "What has to change when your invoices are made in spreadsheets, the data problems we see most, and where to start.",
    },
    title: "UAE e-invoicing when your invoices live in spreadsheets",
    lede: "Spreadsheets are a fine way to make an invoice for a person to read. E-invoicing needs invoices a machine can read, so the same data has to be complete, consistent and in the same shape every time.",
    published: "2026-11-07",
    sections: [
      {
        heading: "What changes",
        paragraphs: [
          "Under UAE e-invoicing, an invoice is no longer a document you email. It is structured data, in the UAE's e-invoice data format, sent through an Accredited Service Provider to your customer's provider, with tax data reported to the Federal Tax Authority.",
          "You can keep making invoices in a spreadsheet for now, but each one has to reach your provider as data. That means every field the format needs has to exist in your sheet, filled in the same way on every row.",
        ],
      },
      {
        heading: "What your sheet needs",
        paragraphs: ["One row per invoice line works best, with a column for each of these:"],
        list: [
          "Invoice number, unique to each invoice",
          "Invoice date, written the same way on every row",
          "Your TRN, and your customer's TRN for business customers",
          "Customer name and address",
          "Item description, quantity and unit price",
          "Line amount before VAT, VAT rate and VAT amount",
          "Currency, and the exchange rate to AED for any other currency",
          "For a credit note, the number of the invoice it corrects",
        ],
      },
      {
        heading: "The problems we see most",
        paragraphs: [
          "Dates typed in different formats, so 03/11 means March on one row and November on the next. TRNs typed with spaces, missing a digit, or missing altogether. VAT amounts that were typed rather than calculated, so they no longer match the line. Credit notes that do not say which invoice they correct. Invoice numbers reused when a sheet was copied.",
          "None of these is hard to fix on its own. The work is finding every one of them, across months of invoices, before your provider rejects them.",
        ],
      },
      {
        heading: "Where to start",
        paragraphs: [
          "Export a few months of sales invoices from your sheet as CSV or XLSX and run the free invoice check. It runs in your browser and shows which lines are ready and what to fix. Then check your deadline with the readiness check.",
        ],
      },
    ],
  },
];

export const guideNextHeading = "Where to go next.";

export const guideNext: Related[] = [
  {
    title: "Free invoice check",
    body: "See which of your invoice lines are ready. The file never leaves your device.",
    link: { label: "Run a free invoice check", href: routes.einvoiceFreeCheck },
  },
  {
    title: "Readiness check",
    body: "Your deadlines, what to do next, and the penalties that apply if you are late.",
    link: { label: "Check your readiness", href: routes.einvoiceReadiness },
  },
  {
    title: "Talk to us",
    body: "Tell us how you invoice today, and we will call you back.",
    link: { label: "Ask for a call back", href: `${routes.einvoice}#callback` },
  },
];
