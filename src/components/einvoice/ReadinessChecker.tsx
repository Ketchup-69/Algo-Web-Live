"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button, Link, Status } from "@/components/ui";
import { Icon } from "@/components/product/Icon";
import { BookDemo } from "@/components/sections/BookDemo";
import { readinessForm as form, readinessResult as copy, readinessRules } from "@/content/einvoice";
import { assess, uaeToday, type Answers, type Assessment } from "@/lib/einvoice/readiness";
import { fill, longDate, wholeAmount } from "@/lib/einvoice/format";
import { ChoiceGroup, Panel, controlClass } from "./fields";

type Draft = Omit<Answers, "monthlyInvoices"> & { monthlyInvoices: string };

const START: Draft = {
  entity: "business",
  revenue: "under_50m",
  sells: "b2b",
  asp: "not_started",
  invoicing: "spreadsheets",
  monthlyInvoices: "",
};

/**
 * The readiness check: six questions, then the visitor's group, deadlines,
 * next steps and a penalty estimate. Runs entirely on the page; nothing is
 * sent anywhere. The questions are in the static HTML; only the result is
 * drawn after the visitor asks for it.
 */
export function ReadinessChecker() {
  const [draft, setDraft] = useState<Draft>(START);
  const [countError, setCountError] = useState(false);
  const [result, setResult] = useState<{ assessment: Assessment; count: number } | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const q = form.questions;

  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const raw = draft.monthlyInvoices.trim();
    const count = raw === "" ? 0 : Number(raw);
    if (!Number.isInteger(count) || count < 0) {
      setCountError(true);
      return;
    }
    setCountError(false);
    setResult({ assessment: assess({ ...draft, monthlyInvoices: count }, readinessRules, uaeToday()), count });
    requestAnimationFrame(() => resultHeading.current?.focus());
  };

  const a = result?.assessment;

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <Panel>
        <form onSubmit={submit} noValidate className="flex flex-col gap-8">
          <ChoiceGroup name="entity" label={q.entity.label} options={q.entity.options} value={draft.entity} onChange={set("entity")} />
          <ChoiceGroup
            name="revenue"
            label={q.revenue.label}
            hint={q.revenue.hint}
            options={q.revenue.options}
            value={draft.revenue}
            disabled={draft.entity === "government"}
            onChange={set("revenue")}
          />
          <ChoiceGroup name="sells" label={q.sells.label} options={q.sells.options} value={draft.sells} onChange={set("sells")} />
          <ChoiceGroup name="asp" label={q.asp.label} options={q.asp.options} value={draft.asp} onChange={set("asp")} />
          <ChoiceGroup name="invoicing" label={q.invoicing.label} options={q.invoicing.options} value={draft.invoicing} onChange={set("invoicing")} />
          <div>
            <label htmlFor="monthly-invoices" className="text-base font-semibold text-fg">
              {q.monthlyInvoices.label}
            </label>
            <p id="monthly-invoices-hint" className="mt-1 text-sm text-fg-muted">
              {q.monthlyInvoices.hint}
            </p>
            <input
              id="monthly-invoices"
              inputMode="numeric"
              autoComplete="off"
              value={draft.monthlyInvoices}
              onChange={(e) => set("monthlyInvoices")(e.target.value)}
              aria-describedby={countError ? "monthly-invoices-hint monthly-invoices-error" : "monthly-invoices-hint"}
              aria-invalid={countError || undefined}
              className={`${controlClass} mt-3 max-w-[12rem] tabular-nums`}
            />
            {countError ? (
              <p id="monthly-invoices-error" className="mt-2 border-l-2 border-fg pl-3 text-sm font-medium text-fg">
                {form.invalidCount}
              </p>
            ) : null}
          </div>
          <Button type="submit" size="lg" className="self-start">
            {form.submit}
          </Button>
        </form>
      </Panel>

      <div aria-live="polite">
        {a && result ? (
          <Panel className="flex flex-col gap-8">
            <h2 ref={resultHeading} tabIndex={-1} className="font-display text-2xl font-semibold text-fg focus:outline-none">
              {copy.heading}
            </h2>

            {!a.inScope ? <p className="text-base text-fg">{copy.outOfScope}</p> : null}

            <dl className="grid gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3">
              <div className="bg-surface p-5">
                <dt className="text-sm text-fg-muted">{copy.groupLabel}</dt>
                <dd className="mt-1.5 text-base font-semibold text-fg">{copy.groups[a.group]}</dd>
              </div>
              <div className="bg-surface p-5">
                <dt className="text-sm text-fg-muted">{copy.aspByLabel}</dt>
                <dd className="mt-1.5 text-base font-semibold text-fg tabular-nums">{longDate(a.aspBy)}</dd>
                <dd className="mt-2">{a.aspPassed ? <Status tone="attention">{copy.passed}</Status> : null}</dd>
              </div>
              <div className="bg-surface p-5">
                <dt className="text-sm text-fg-muted">{copy.liveFromLabel}</dt>
                <dd className="mt-1.5 text-base font-semibold text-fg tabular-nums">{longDate(a.liveFrom)}</dd>
                <dd className="mt-2">
                  <Status tone={a.daysToLive > 0 ? "neutral" : "attention"}>
                    {a.daysToLive > 0 ? fill(copy.daysLeft, { days: a.daysToLive }) : copy.live}
                  </Status>
                </dd>
              </div>
            </dl>

            <section>
              <h3 className="text-lg font-semibold text-fg">{copy.actionsHeading}</h3>
              <ul className="mt-4 flex flex-col gap-3">
                {a.actions.map((id) => (
                  <li key={id} className="flex items-start gap-3 text-base text-fg">
                    <span aria-hidden="true" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-tile-green text-fg">
                      <Icon name="check" className="size-4" />
                    </span>
                    <span>
                      {fill(copy.actions[id], { date: longDate(a.aspBy) })}
                      {id === "check_data" ? (
                        <>
                          {" "}
                          <Link href={copy.checkDataLink.href}>{copy.checkDataLink.label}</Link>
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {a.inScope ? (
              <section>
                <h3 className="text-lg font-semibold text-fg">{copy.penaltyHeading}</h3>
                <p className="mt-2 text-base text-fg-muted">{copy.penaltyIntro}</p>
                <dl className="mt-4 flex flex-col">
                  <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-border py-3">
                    <dt className="text-base text-fg">{copy.penaltySystem}</dt>
                    <dd className="text-base font-semibold text-fg tabular-nums">
                      {fill(copy.penaltySystemAmount, { amount: wholeAmount(readinessRules.perMonthNoSystem) })}
                    </dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-y border-border py-3">
                    <dt className="text-base text-fg">{copy.penaltyInvoices}</dt>
                    <dd className="text-base font-semibold text-fg tabular-nums">
                      {fill(copy.penaltyInvoicesAmount, {
                        each: wholeAmount(readinessRules.perInvoice),
                        cap: wholeAmount(readinessRules.perInvoiceMonthlyCap),
                      })}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-base font-semibold text-fg tabular-nums">
                  {fill(copy.penaltyEstimate, { count: wholeAmount(result.count), total: wholeAmount(a.penalty.total) })}
                </p>
              </section>
            ) : null}

            <p className="text-sm text-fg-muted">{copy.source}</p>

            <div className="border-t border-border pt-6">
              <h3 className="text-lg font-semibold text-fg">{copy.helpHeading}</h3>
              <p className="mt-1 text-base text-fg-muted">{copy.helpBody}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button href={copy.helpCta.href} external={false}>
                  {copy.helpCta.label}
                </Button>
                <BookDemo variant="secondary" />
              </div>
            </div>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
