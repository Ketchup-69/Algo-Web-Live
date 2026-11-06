/** Small display helpers for the e-invoicing pages. */

/** Replaces each `{key}` in a content string with its value. */
export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));

/** "31 July 2026" from an ISO date, independent of the visitor's time zone. */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/** "5,000" from a whole number of dirhams. */
export const wholeAmount = (value: { toFixed: (dp: number) => string } | number) =>
  new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 }).format(
    typeof value === "number" ? value : Number(value.toFixed(0)),
  );
