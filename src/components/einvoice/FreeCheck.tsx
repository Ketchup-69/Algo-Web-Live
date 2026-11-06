"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button, Status, type StatusTone } from "@/components/ui";
import { fieldLabels, freeCheckTool as copy, ruleCopy } from "@/content/einvoice";
import { FIELDS, REQUIRED, detectHeaderRow, proposeMapping, type Field, type Mapping } from "@/lib/einvoice/fields";
import { runCheck, type CheckResult, type IssueGroup, type Severity } from "@/lib/einvoice/check";
import { readInvoiceFile, type ReadError, type Rows } from "@/lib/einvoice/read-file";
import { SAMPLE_FILENAME, sampleCsv, sampleRows } from "@/lib/einvoice/sample";
import { uaeToday } from "@/lib/einvoice/readiness";
import { fill } from "@/lib/einvoice/format";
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
 * The free invoice check (einvoice/SPEC.md §3A). The visitor opens a CSV or
 * XLSX file, confirms the column mapping and runs the deterministic rules.
 * Everything happens in this tab: the file is read with the File API and is
 * never uploaded, stored or sent anywhere, and no AI is involved.
 */
export function FreeCheck() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<ReadError | null>(null);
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

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setReading(true);
    setResult(null);
    const read = await readInvoiceFile(file);
    setReading(false);
    if ("error" in read) {
      setLoaded(null);
      setError(read.error);
    } else load(file.name, read.rows);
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
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <label htmlFor="invoice-file" className="text-base font-semibold text-fg">
              {copy.fileLabel}
            </label>
            <p id="invoice-file-hint" className="mt-1 text-sm text-fg-muted">
              {copy.fileHint}
            </p>
            <input
              ref={fileInput}
              id="invoice-file"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-describedby="invoice-file-hint"
              onChange={onFile}
              className="mt-3 block w-full max-w-md text-base text-fg file:mr-4 file:h-11 file:cursor-pointer file:rounded-control file:border file:border-border-strong file:bg-surface file:px-4 file:font-semibold file:text-fg hover:file:bg-bg-subtle"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => load(SAMPLE_FILENAME, sampleRows())}>
              {copy.sampleButton}
            </Button>
            <Button variant="ghost" onClick={downloadSample}>
              {copy.sampleDownload}
            </Button>
          </div>
        </div>
        <p className="mt-6 text-sm text-fg-muted">{copy.privacyNote}</p>
        <div aria-live="polite">
          {reading ? <p className="mt-4 text-base text-fg">{copy.reading}</p> : null}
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

            {result.groups.length === 0 ? (
              <p className="mt-8 text-base font-semibold text-fg">{copy.noIssues}</p>
            ) : (
              <ul className="mt-8 flex flex-col">
                {result.groups.map((group) => {
                  const text = ruleCopy[group.rule];
                  const field = fieldName(group.field);
                  return (
                    <li key={`${group.rule}:${group.field ?? ""}`} className="grid gap-3 border-t border-border py-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
                      <div>
                        <Status tone={TONE[group.severity]}>{copy.severity[group.severity]}</Status>
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-fg">{fill(text.title, { field })}</h3>
                        <p className="mt-1 text-base text-fg-muted">{fill(text.fix, { field })}</p>
                        <p className="mt-2 text-sm text-fg tabular-nums">
                          <span className="font-semibold">
                            {isFileLevel(group)
                              ? copy.foundFile
                              : group.count === 1
                                ? isInvoiceLevel(group) ? copy.foundInvoice : copy.foundLine
                                : fill(isInvoiceLevel(group) ? copy.foundInvoices : copy.foundLines, { count: group.count })}
                          </span>
                          {!isFileLevel(group) && group.examples.length > 0 ? (
                            <span className="text-fg-muted">
                              {". "}
                              {isInvoiceLevel(group) ? copy.invoicesLabel : copy.rowsLabel}: {group.examples.join(", ")}
                              {group.count > group.examples.length ? ", …" : ""}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-6 border-t border-border pt-6 text-sm text-fg-muted">{copy.disclaimer}</p>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
