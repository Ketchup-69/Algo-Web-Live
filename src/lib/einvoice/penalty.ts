/**
 * The free check's penalty estimate. The only penalty tied to individual
 * invoices is the one for an invoice not issued electronically (AED 100 each,
 * capped per calendar month), and an invoice with data errors is likely to be
 * rejected by the provider. So: invoices with errors in each month, times the
 * per-invoice amount, capped per month; the highest month is the figure shown.
 * Amounts come from `readinessRules`, never from here.
 */

import { Decimal } from "./values.ts";
import type { ReadinessRules } from "./readiness.ts";

export type PenaltyEstimate = {
  /** Invoices with at least one error. */
  invoices: number;
  /** Up to this much in a month, at the rate seen in the file. */
  perMonth: Decimal;
};

export function estimatePenalty(byMonth: Record<string, number>, rules: Pick<ReadinessRules, "perInvoice" | "perInvoiceMonthlyCap">): PenaltyEstimate | null {
  const invoices = Object.values(byMonth).reduce((sum, n) => sum + n, 0);
  if (invoices === 0) return null;
  const monthly = (count: number) => Decimal.min(new Decimal(count).times(rules.perInvoice), rules.perInvoiceMonthlyCap);
  const dated = Object.entries(byMonth).filter(([month]) => month !== "");
  // With no readable dates, treat the whole file as one month.
  const perMonth = dated.length === 0 ? monthly(invoices) : Decimal.max(...dated.map(([, count]) => monthly(count)));
  return { invoices, perMonth };
}
