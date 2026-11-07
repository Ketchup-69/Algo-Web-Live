"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import { Button, Link, Status, type StatusTone } from "@/components/ui";
import { Icon } from "@/components/product/Icon";
import { costNote, fieldLabels, freeCheckTool as copy, pdfResults, pdfRuleCopy, readinessRules, ruleCopy } from "@/content/einvoice";

import { estimatePenalty } from "@/lib/einvoice/penalty";
import { FIELDS, REQUIRED, detectHeaderRow, proposeMapping, type Field, type Mapping } from "@/lib/einvoice/fields";
import { runCheck, type CheckResult, type IssueGroup, type Severity } from "@/lib/einvoice/check";
import { readInvoiceFile, type ReadError, type Rows } from "@/lib/einvoice/read-file";
import { SAMPLE_FILENAME, sampleCsv, sampleRows } from "@/lib/einvoice/sample";
import { uaeToday } from "@/lib/einvoice/readiness";
import { fill, wholeAmount } from "@/lib/einvoice/format";
import { checkPdfInvoices, type PdfCheckResult } from "@/lib/einvoice/pdf-check";
import { collectPdfs, isPdfInput, readPdfs, type PdfReadError } from "@/lib/einvoice/pdf-text";
import { routes } from "@/content/site";
import { Panel, controlClass } from "./fields";

type Loaded = { name: string; rows: Rows; headerRow: number; mapping: Mapping };

const TONE: Record<Severity, StatusTone> = { error: "attention", warning: "neutral", info: "neutral" };

/** Spreadsheet column letters: 0 is A, 26 is AA. */
const letters = (index: number) => {
  let out = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
  return out;
};

const isFileLevel = (group: IssueGroup) => group.rule.startsWith("UAE-F");
const isInvoiceLevel = (group: IssueGroup) => group.rule.startsWith("UAE-I");

/**
 * The progress bar while files are read. With a share it fills to match;
 * without one (opening a ZIP or a spreadsheet) a short band moves along it.
 * Transform only; still under reduced motion.
 */
function ReadProgress({ text, share }: { text: string; share: number | null }) {
  const percent = share === null ? undefined : Math.round(Math.min(Math.max(share, 0), 1) * 100);
  return (
    <div className="mt-6 max-w-xl">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-base font-medium text-fg tabular-nums [overflow-wrap:anywhere]">{text}</p>
        {percent !== undefined ? <p className="text-sm text-fg-muted tabular-nums">{percent}%</p> : null}
      </div>
      <div
        role="progressbar"
        aria-label={copy.progressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={text}
        className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-bg-subtle ring-1 ring-border ring-inset"
      >
        {percent !== undefined ? (
          <div
            className="h-full origin-left rounded-full bg-success transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        ) : (
          <div className="progress-sweep h-full w-1/3 rounded-full bg-success" />
        )}
      </div>
    </div>
  );
}

/** What the errors could cost after go-live: shown only when invoices have errors. */
function CostNote({ byMonth }: { byMonth: Record<string, number> }) {
  const estimate = estimatePenalty(byMonth, readinessRules);
  if (!estimate) return null;
  return (
    <section className="mt-8 rounded-card border border-border-strong bg-bg-subtle p-5 sm:p-6">
      <h3 className="text-lg font-semibold text-fg">{costNote.heading}</h3>
      <p className="mt-2 text-base text-fg">
        {fill(costNote.body, { each: wholeAmount(readinessRules.perInvoice), cap: wholeAmount(readinessRules.perInvoiceMonthlyCap) })}
      </p>
      <p className="mt-3 text-base text-fg tabular-nums">
        {estimate.invoices === 1 ? costNote.countOne : fill(costNote.count, { count: estimate.invoices })}{" "}
        <strong className="font-semibold">{fill(costNote.estimate, { amount: wholeAmount(estimate.perMonth) })}</strong>
      </p>
      <p className="mt-3 text-sm text-fg-muted">
        {costNote.note} <Link href={costNote.link.href}>{costNote.link.label}</Link>
      </p>
    </section>
  );
}

type IssueRow = { key: string; severity: Severity; title: string; fix: string; found: string; examplesLabel?: string; examples: string[]; more: boolean };

/** Findings, worst first: severity, what is wrong, how to fix it, where. */
function IssueList({ items }: { items: IssueRow[] }) {
  return (
    <ul className="mt-8 flex flex-col">
      {items.map((item) => (
        <li key={item.key} className="grid gap-3 border-t border-border py-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div>
            <Status tone={TONE[item.severity]}>{copy.severity[item.severity]}</Status>
          </div>
          <div>
            <h3 className="text-base font-semibold text-fg">{item.title}</h3>
            <p className="mt-1 text-base text-fg-muted">{item.fix}</p>
            <p className="mt-2 text-sm text-fg tabular-nums [overflow-wrap:anywhere]">
              <span className="font-semibold">{item.found}</span>
              {item.examplesLabel && item.examples.length > 0 ? (
                <span className="text-fg-muted">
                  {". "}
                  {item.examplesLabel}: {item.examples.join(", ")}
                  {item.more ? ", …" : ""}
                </span>
              ) : null}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The PDF check's results: summary, findings, then what was read from each file. */
function PdfResults({ result }: { result: PdfCheckResult }) {
  const total = result.files.length;
  return (
    <>
      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <p className="font-display text-3xl font-bold text-fg tabular-nums">{fill(pdfResults.readyLine, { ready: result.readyFiles, total })}</p>
          <p className="mt-3 text-base text-fg-muted">{pdfResults.cleared}</p>
        </div>
        <dl className="flex gap-6">
          {(["error", "warning", "info"] as const).map((severity) => (
            <div key={severity}>
              <dt className="text-sm text-fg-muted">{copy.countLabels[severity]}</dt>
              <dd className="font-display text-2xl font-bold text-fg tabular-nums">{result.counts[severity]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <CostNote byMonth={result.errorInvoicesByMonth} />

      {result.groups.length === 0 ? (
        <p className="mt-8 text-base font-semibold text-fg">{copy.noIssues}</p>
      ) : (
        <IssueList
          items={result.groups.map((group) => ({
            key: group.rule,
            severity: group.severity,
            title: pdfRuleCopy[group.rule].title,
            fix: pdfRuleCopy[group.rule].fix,
            found: group.count === 1 ? pdfResults.foundFile : fill(pdfResults.foundFiles, { count: group.count }),
            examplesLabel: pdfResults.filesLabel,
            examples: group.examples,
            more: group.count > group.examples.length,
          }))}
        />
      )}

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="mb-3 text-left text-base font-semibold text-fg">{pdfResults.tableCaption}</caption>
          <thead>
            <tr className="border-b border-border-strong text-fg-muted">
              {Object.values(pdfResults.columns).map((label) => (
                <th key={label} scope="col" className="py-2 pr-4 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.files.map((file) => {
              const inv = file.invoice;
              const value = (v: string | null | undefined) => v ?? <span className="text-fg-muted">{pdfResults.notFound}</span>;
              return (
                <tr key={file.name} className="border-b border-border align-top">
                  <th scope="row" className="max-w-[16rem] py-2.5 pr-4 font-medium text-fg [overflow-wrap:anywhere]">
                    {file.name}
                  </th>
                  <td className="py-2.5 pr-4 text-fg">{inv ? value(inv.number) : ""}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-fg tabular-nums">{inv ? value(inv.date) : ""}</td>
                  <td className="py-2.5 pr-4 text-fg tabular-nums">{inv ? value(inv.supplierTrn) : ""}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-fg tabular-nums">{inv ? value(inv.total?.toFixed(2)) : ""}</td>
                  <td className="py-2.5">
                    <Status tone={!inv ? "attention" : file.ready ? "success" : "attention"}>
                      {!inv ? pdfResults.status.unreadable : file.ready ? pdfResults.status.ready : pdfResults.status.work}
                    </Status>
                    {file.scanned && <span className="mt-1 block text-xs text-fg-muted">{pdfResults.fromScan}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result.files.some((file) => file.scanned) && <p className="mt-4 text-sm text-fg-muted">{pdfResults.scanNote}</p>}
      <p className="mt-8 text-base text-fg">{pdfResults.note}</p>
      <p className="mt-4 border-t border-border pt-6 text-sm text-fg-muted">{pdfResults.disclaimer}</p>
    </>
  );
}

/**
 * The free invoice check (einvoice/SPEC.md §3A). The visitor opens a CSV or
 * XLSX file, confirms the column mapping and runs the deterministic rules.
 * Everything happens in this tab: the file is read with the File API and is
 * never uploaded, stored or sent anywhere, and no AI is involved.
 */
export function FreeCheck() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<ReadError | PdfReadError | "mixed" | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{ done: number; total: number; current: number } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<PdfCheckResult | null>(null);
  const [sellerTrn, setSellerTrn] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const mappingHeading = useRef<HTMLHeadingElement>(null);

  const load = (name: string, rows: Rows) => {
    const headerRow = detectHeaderRow(rows);
    setLoaded({ name, rows, headerRow, mapping: proposeMapping(rows[headerRow] ?? []) });
    setResult(null);
    setError(null);
    requestAnimationFrame(() => mappingHeading.current?.focus());
  };

  const [dragging, setDragging] = useState(false);
  // Off by default: a scan's pages are sent to the scan reader only if ticked.
  const [readScans, setReadScans] = useState(false);
  /** Drag events fire on every child entered and left; count them. */
  const dragDepth = useRef(0);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const files = Array.from(input.files ?? []);
    // Let go of the browser's handle on the chosen files straight away.
    input.value = "";
    void handleFiles(files);
  };

  const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");
  const onDragEnter = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current++;
    setDragging(true);
  };
  const onDragOver = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (!reading) void handleFiles(Array.from(event.dataTransfer.files));
  };

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setResult(null);
    setPdfResult(null);
    setLoaded(null);
    setError(null);

    if (isPdfInput(files)) {
      setReading(true);
      setOpening(files.length === 1 ? files[0].name : null);
      const collected = await collectPdfs(files);
      setOpening(null);
      if ("error" in collected) {
        setReading(false);
        setError(collected.error);
        return;
      }
      const total = collected.pdfs.length;
      setPdfProgress({ done: 0, total, current: 0 });
      const read = await readPdfs(collected.pdfs, (done, current) => setPdfProgress({ done, total, current }), readScans);
      setPdfResult(checkPdfInvoices(read));
      setPdfProgress(null);
      setReading(false);
      requestAnimationFrame(() => resultsHeading.current?.focus());
      return;
    }

    if (files.length > 1) {
      setError("mixed");
      return;
    }
    setReading(true);
    setOpening(files[0].name);
    const read = await readInvoiceFile(files[0]);
    setOpening(null);
    setReading(false);
    if ("error" in read) setError(read.error);
    else load(files[0].name, read.rows);
  };

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([sampleCsv()], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = SAMPLE_FILENAME;
    link.click();
    URL.revokeObjectURL(url);
  };

  const setHeaderRow = (value: string) => {
    if (!loaded) return;
    const index = Math.min(Math.max(Number(value) - 1 || 0, 0), Math.min(19, loaded.rows.length - 2));
    setLoaded({ ...loaded, headerRow: index, mapping: proposeMapping(loaded.rows[index] ?? []) });
    setResult(null);
  };

  const setColumn = (field: Field, value: string) => {
    if (!loaded) return;
    const column = value === "" ? null : Number(value);
    const mapping = { ...loaded.mapping };
    // A column can hold one field: move it rather than use it twice.
    if (column !== null) for (const f of FIELDS) if (mapping[f] === column) mapping[f] = null;
    mapping[field] = column;
    setLoaded({ ...loaded, mapping });
    setResult(null);
  };

  const run = () => {
    if (!loaded) return;
    setResult(runCheck(loaded.rows, loaded.headerRow, loaded.mapping, { sellerTrn, today: uaeToday() }));
    requestAnimationFrame(() => resultsHeading.current?.focus());
  };

  const reset = () => {
    setLoaded(null);
    setResult(null);
    setPdfResult(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
    fileInput.current?.focus();
  };

  const headers = loaded ? loaded.rows[loaded.headerRow] ?? [] : [];
  const firstRow = loaded ? loaded.rows[loaded.headerRow + 1] ?? [] : [];
  const fieldName = (field?: Field) => (field ? fieldLabels[field] : "");

  return (
    <div className="flex flex-col gap-8">
      <Panel>
        <div
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center rounded-card border-2 border-dashed px-6 py-10 text-center transition-colors sm:py-12",
            dragging ? "border-fg bg-bg-subtle" : "border-border-strong",
          )}
        >
          <span aria-hidden="true" className="inline-flex size-12 items-center justify-center rounded-control bg-tile-cyan text-fg">
            <Icon name="inbox" className="size-6" />
          </span>
          <p className="mt-5 font-display text-xl font-semibold text-fg">{dragging ? copy.dropActive : copy.dropTitle}</p>
          <p className="mt-1 text-base text-fg-muted">{copy.dropOr}</p>
          <input
            ref={fileInput}
            id="invoice-file"
            type="file"
            multiple
            accept=".csv,.xlsx,.pdf,.zip,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf,application/zip"
            aria-describedby="invoice-file-hint invoice-file-privacy"
            onChange={onFile}
            disabled={reading}
            className="peer sr-only"
          />
          <label
            htmlFor="invoice-file"
            className={cn(
              "mt-3 inline-flex h-12 cursor-pointer items-center justify-center rounded-control px-6 text-base font-semibold",
              "bg-grad-primary text-accent-contrast shadow-control transition-opacity hover:opacity-90",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              "peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
            )}
          >
            {copy.fileLabel}
          </label>
          <ul id="invoice-file-hint" className="mt-6 flex flex-col gap-1 text-sm text-fg-muted">
            {copy.fileHints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ul>
          <p id="invoice-file-privacy" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-fg">
            <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full bg-tile-green text-fg">
              <Icon name="lock" className="size-3.5" />
            </span>
            {copy.privacyNote}
          </p>
          <div className="mt-4 flex max-w-xl items-start gap-3 text-left">
            <input
              id="read-scans"
              type="checkbox"
              checked={readScans}
              onChange={(event) => setReadScans(event.target.checked)}
              disabled={reading}
              aria-describedby="read-scans-hint"
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--fg)] disabled:cursor-not-allowed"
            />
            <div>
              <label htmlFor="read-scans" className="cursor-pointer text-sm font-semibold text-fg">
                {copy.readScansLabel}
              </label>
              <p id="read-scans-hint" className="mt-1 text-sm text-fg-muted">
                {copy.readScansHint} <Link href={routes.privacy}>{copy.privacyLink}</Link>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button variant="secondary" onClick={() => load(SAMPLE_FILENAME, sampleRows())} disabled={reading}>
            {copy.sampleButton}
          </Button>
          <Button variant="ghost" onClick={downloadSample}>
            {copy.sampleDownload}
          </Button>
        </div>

        <div aria-live="polite">
          {reading ? (
            <ReadProgress
              text={pdfProgress ? fill(copy.readingPdfs, pdfProgress) : opening ? fill(copy.opening, { name: opening }) : copy.reading}
              share={pdfProgress ? (pdfProgress.done + pdfProgress.current) / pdfProgress.total : null}
            />
          ) : null}
          {error ? (
            <p role="alert" className="mt-4 border-l-2 border-fg pl-3 text-base font-medium text-fg">
              {copy.errors[error]}
            </p>
          ) : null}
        </div>
      </Panel>

      {loaded ? (
        <Panel>
          <h2 ref={mappingHeading} tabIndex={-1} className="font-display text-2xl font-semibold text-fg focus:outline-none">
            {copy.mappingHeading}
          </h2>
          <p className="mt-2 text-base text-fg-muted">{copy.mappingIntro}</p>
          <p className="mt-2 text-sm font-medium text-fg">{fill(copy.loaded, { name: loaded.name, rows: loaded.rows.length })}</p>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="header-row" className="text-base font-semibold text-fg">
                {copy.headerRowLabel}
              </label>
              <p id="header-row-hint" className="mt-1 text-sm text-fg-muted">
                {copy.headerRowHint}
              </p>
              <input
                id="header-row"
                type="number"
                min={1}
                max={20}
                value={loaded.headerRow + 1}
                onChange={(e) => setHeaderRow(e.target.value)}
                aria-describedby="header-row-hint"
                className={`${controlClass} mt-3 max-w-[8rem] tabular-nums`}
              />
            </div>
            {loaded.mapping.seller_trn === null ? (
              <div>
                <label htmlFor="seller-trn" className="text-base font-semibold text-fg">
                  {copy.sellerTrnLabel}
                </label>
                <p id="seller-trn-hint" className="mt-1 text-sm text-fg-muted">
                  {copy.sellerTrnHint}
                </p>
                <input
                  id="seller-trn"
                  inputMode="numeric"
                  autoComplete="off"
                  value={sellerTrn}
                  onChange={(e) => {
                    setSellerTrn(e.target.value);
                    setResult(null);
                  }}
                  aria-describedby="seller-trn-hint"
                  className={`${controlClass} mt-3 max-w-[16rem] tabular-nums`}
                />
              </div>
            ) : null}
          </div>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-base">
              <thead>
                <tr className="border-b border-border-strong text-sm text-fg-muted">
                  <th scope="col" className="py-2 pr-4 font-semibold">{copy.fieldColumn}</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">{copy.fileColumn}</th>
                  <th scope="col" className="py-2 font-semibold">{copy.firstValueColumn}</th>
                </tr>
              </thead>
              <tbody>
                {FIELDS.map((field) => {
                  const column = loaded.mapping[field];
                  const id = `map-${field}`;
                  return (
                    <tr key={field} className="border-b border-border">
                      <th scope="row" className="py-2.5 pr-4 font-medium text-fg">
                        <label htmlFor={id}>{fieldLabels[field]}</label>
                        {REQUIRED.includes(field) ? <span className="ml-2 text-sm font-normal text-fg-muted">{copy.required}</span> : null}
                      </th>
                      <td className="py-2.5 pr-4">
                        <select id={id} value={column ?? ""} onChange={(e) => setColumn(field, e.target.value)} className={`${controlClass} min-w-[12rem]`}>
                          <option value="">{copy.notInFile}</option>
                          {headers.map((header, index) => (
                            <option key={index} value={index}>
                              {letters(index)}: {header || copy.unnamedColumn}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="max-w-[16rem] truncate py-2.5 text-sm text-fg-muted tabular-nums">
                        {column === null ? "" : firstRow[column] ?? ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" onClick={run}>
              {copy.run}
            </Button>
            <Button size="lg" variant="ghost" onClick={reset}>
              {copy.again}
            </Button>
          </div>
        </Panel>
      ) : null}

      <div aria-live="polite">
        {pdfResult ? (
          <Panel>
            <h2 ref={resultsHeading} tabIndex={-1} className="font-display text-2xl font-semibold text-fg focus:outline-none">
              {copy.resultsHeading}
            </h2>
            <PdfResults result={pdfResult} />
            <div className="mt-8">
              <Button size="lg" variant="secondary" onClick={reset}>
                {copy.again}
              </Button>
            </div>
          </Panel>
        ) : null}
        {result ? (
          <Panel>
            <h2 ref={resultsHeading} tabIndex={-1} className="font-display text-2xl font-semibold text-fg focus:outline-none">
              {copy.resultsHeading}
            </h2>
            <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <div>
                <p className="font-display text-4xl font-bold text-fg tabular-nums">{fill(copy.readiness, { percent: result.readiness })}</p>
                <div
                  aria-hidden="true"
                  className="mt-4 h-2 w-full max-w-md overflow-hidden rounded-full bg-bg-subtle"
                >
                  <div className="h-full origin-left rounded-full bg-success" style={{ transform: `scaleX(${result.readiness / 100})` }} />
                </div>
                <p className="mt-3 text-base text-fg-muted tabular-nums">
                  {fill(copy.summary, { clean: result.cleanLines, lines: result.lines, invoices: result.invoices })}
                </p>
              </div>
              <dl className="flex gap-6">
                {(["error", "warning", "info"] as const).map((severity) => (
                  <div key={severity}>
                    <dt className="text-sm text-fg-muted">{copy.countLabels[severity]}</dt>
                    <dd className="font-display text-2xl font-bold text-fg tabular-nums">{result.counts[severity]}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <CostNote byMonth={result.errorInvoicesByMonth} />

            {result.groups.length === 0 ? (
              <p className="mt-8 text-base font-semibold text-fg">{copy.noIssues}</p>
            ) : (
              <IssueList
                items={result.groups.map((group) => {
                  const text = ruleCopy[group.rule];
                  const field = fieldName(group.field);
                  return {
                    key: `${group.rule}:${group.field ?? ""}`,
                    severity: group.severity,
                    title: fill(text.title, { field }),
                    fix: fill(text.fix, { field }),
                    found: isFileLevel(group)
                      ? copy.foundFile
                      : group.count === 1
                        ? isInvoiceLevel(group)
                          ? copy.foundInvoice
                          : copy.foundLine
                        : fill(isInvoiceLevel(group) ? copy.foundInvoices : copy.foundLines, { count: group.count }),
                    examplesLabel: isFileLevel(group) ? undefined : isInvoiceLevel(group) ? copy.invoicesLabel : copy.rowsLabel,
                    examples: group.examples,
                    more: group.count > group.examples.length,
                  };
                })}
              />
            )}
            <p className="mt-6 border-t border-border pt-6 text-sm text-fg-muted">{copy.disclaimer}</p>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
