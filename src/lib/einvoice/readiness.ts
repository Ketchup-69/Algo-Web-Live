/**
 * The readiness check's logic: which group a business is in, its two
 * deadlines, what to do next and a monthly penalty estimate. Pure, so it can
 * be tested in Node. The dates and amounts themselves are content
 * (`readinessRules` in src/content/einvoice.ts), kept beside their source.
 */

import { Decimal } from "./values.ts";

export type Answers = {
  entity: "business" | "government";
  revenue: "50m_plus" | "under_50m";
  sells: "b2b" | "both" | "b2c_only";
  asp: "appointed" | "choosing" | "not_started";
  invoicing: "spreadsheets" | "software" | "erp";
  /** Invoices and credit notes issued in a typical month. */
  monthlyInvoices: number;
};

export type Group = "large" | "other" | "government";

export type ReadinessRules = {
  /** ISO dates per group. */
  deadlines: Record<Group, { aspBy: string; liveFrom: string }>;
  /** AED per month without an e-invoicing system once it is required. */
  perMonthNoSystem: number;
  /** AED per invoice not issued electronically. */
  perInvoice: number;
  /** AED cap per calendar month on the per-invoice penalty. */
  perInvoiceMonthlyCap: number;
};

export type ActionId =
  | "appoint_asp_now"
  | "appoint_asp"
  | "confirm_asp_format"
  | "check_data"
  | "collect_buyer_trns"
  | "spreadsheet_template"
  | "software_export"
  | "erp_mapping"
  | "credit_notes"
  | "owner_and_approvals"
  | "watch_b2c";

export type Assessment = {
  inScope: boolean;
  group: Group;
  aspBy: string;
  liveFrom: string;
  aspPassed: boolean;
  /** Whole days from today to the go-live date; zero or less once it has passed. */
  daysToLive: number;
  actions: ActionId[];
  penalty: { system: Decimal; invoices: Decimal; total: Decimal };
};

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

export function assess(answers: Answers, rules: ReadinessRules, today: string): Assessment {
  const group: Group = answers.entity === "government" ? "government" : answers.revenue === "50m_plus" ? "large" : "other";
  const { aspBy, liveFrom } = rules.deadlines[group];
  const aspPassed = today > aspBy;
  const inScope = answers.sells !== "b2c_only";

  const actions: ActionId[] = [];
  if (!inScope) actions.push("watch_b2c");
  else {
    if (answers.asp !== "appointed") actions.push(aspPassed ? "appoint_asp_now" : "appoint_asp");
    actions.push("confirm_asp_format", "check_data", "collect_buyer_trns");
    actions.push(answers.invoicing === "spreadsheets" ? "spreadsheet_template" : answers.invoicing === "software" ? "software_export" : "erp_mapping");
    actions.push("credit_notes", "owner_and_approvals");
  }

  const invoices = Decimal.min(
    new Decimal(Math.max(0, Math.floor(answers.monthlyInvoices || 0))).times(rules.perInvoice),
    rules.perInvoiceMonthlyCap,
  );
  const system = new Decimal(rules.perMonthNoSystem);

  return {
    inScope,
    group,
    aspBy,
    liveFrom,
    aspPassed,
    daysToLive: days(today, liveFrom),
    actions,
    penalty: inScope ? { system, invoices, total: system.plus(invoices) } : { system: new Decimal(0), invoices: new Decimal(0), total: new Decimal(0) },
  };
}

/** Today in the UAE (UTC+4), as an ISO date. */
export const uaeToday = (now = new Date()) => new Date(now.getTime() + 4 * 3600000).toISOString().slice(0, 10);
