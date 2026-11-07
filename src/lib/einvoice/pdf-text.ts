/**
 * Reads the text out of PDF invoices in the browser, for pdf-check.ts. The
 * PDF library is loaded only when a visitor chooses a PDF or a ZIP, so the
 * page itself stays light. Nothing is uploaded: the files are read from
 * memory, and each document is destroyed as soon as its text is out, so no
 * copy is kept after the check (einvoice/SPEC.md §3A).
 */

import { groupLines, type PdfFile, type TextItem } from "./pdf-check";
import { unzipBytes } from "./read-file";

/** Limits that keep a browser tab responsive. */
export const PDF_LIMITS = { files: 200, fileBytes: 100 * 1024 * 1024, zipBytes: 100 * 1024 * 1024 };

export type PdfReadError = "too-many" | "zip-too-large" | "zip-unreadable" | "no-pdfs";

/** An input file for the PDF check: a PDF, or a ZIP of PDFs. */
const isPdf = (name: string) => name.toLowerCase().endsWith(".pdf");
const isZip = (name: string) => name.toLowerCase().endsWith(".zip");
/** Folders, and the hidden copies some systems add to a zip. */
const skipEntry = (name: string) => name.endsWith("/") || name.startsWith("__MACOSX/") || name.split("/").pop()!.startsWith(".");

export const isPdfInput = (files: File[]) => files.length > 0 && files.every((f) => isPdf(f.name) || isZip(f.name));

/** The PDFs to check, from the chosen files: PDFs as they are, ZIPs opened. */
export async function collectPdfs(files: File[]): Promise<{ pdfs: { name: string; bytes: Uint8Array | null }[] } | { error: PdfReadError }> {
  const pdfs: { name: string; bytes: Uint8Array | null }[] = [];
  for (const file of files) {
    if (isZip(file.name)) {
      if (file.size > PDF_LIMITS.zipBytes) return { error: "zip-too-large" };
      try {
        const entries = await unzipBytes(await file.arrayBuffer(), (name) => isPdf(name) && !skipEntry(name));
        for (const [name, bytes] of entries) pdfs.push({ name: `${file.name}/${name}`, bytes: bytes.length > PDF_LIMITS.fileBytes ? null : bytes });
      } catch {
        return { error: "zip-unreadable" };
      }
    } else {
      pdfs.push({ name: file.name, bytes: file.size > PDF_LIMITS.fileBytes ? null : new Uint8Array(await file.arrayBuffer()) });
    }
    if (pdfs.length > PDF_LIMITS.files) return { error: "too-many" };
  }
  if (pdfs.length === 0) return { error: "no-pdfs" };
  pdfs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return { pdfs };
}

// The legacy build: the standard one relies on JavaScript features most
// browsers do not ship yet (Math.sumPrecise, Map.getOrInsertComputed), and
// fails on every file there. The legacy build carries its own fill-ins.
type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let library: Promise<PdfJs> | null = null;

/** The PDF library and its worker, loaded once, on first use. */
function loadLibrary(): Promise<PdfJs> {
  library ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), {
      type: "module",
    });
    return pdfjs;
  });
  return library;
}

/** Text items from every page, for groupLines. */
export async function pdfText(bytes: Uint8Array, onPage?: (done: number, pages: number) => void): Promise<string[] | "image-only"> {
  const pdfjs = await loadLibrary();
  // The library takes ownership of the bytes it is given; it gets its own copy.
  const task = pdfjs.getDocument({ data: bytes.slice(), disableFontFace: true, stopAtErrors: false });
  try {
    const doc = await task.promise;
    const lines: string[] = [];
    for (let page = 1; page <= doc.numPages; page++) {
      const content = await (await doc.getPage(page)).getTextContent();
      const items: TextItem[] = [];
      for (const item of content.items) {
        if ("str" in item) items.push({ str: item.str, x: item.transform[4], y: item.transform[5] });
      }
      lines.push(...groupLines(items));
      onPage?.(page, doc.numPages);
    }
    return lines.join("").trim() === "" ? "image-only" : lines;
  } finally {
    // Frees the document and everything read from it.
    await task.destroy();
  }
}

/**
 * Reads each PDF in turn. `onProgress` gets the files finished so far, and
 * the share of the current file read (0 to 1), page by page.
 */
export async function readPdfs(
  pdfs: { name: string; bytes: Uint8Array | null }[],
  onProgress: (done: number, current: number) => void,
): Promise<PdfFile[]> {
  const out: PdfFile[] = [];
  for (const [index, pdf] of pdfs.entries()) {
    if (!pdf.bytes) out.push({ name: pdf.name, lines: null, error: "unreadable" });
    else {
      try {
        const text = await pdfText(pdf.bytes, (page, pages) => onProgress(index, page / pages));
        out.push(text === "image-only" ? { name: pdf.name, lines: null, error: "image-only" } : { name: pdf.name, lines: text });
      } catch {
        out.push({ name: pdf.name, lines: null, error: "unreadable" });
      }
      // Drop this file's bytes as soon as it has been read.
      pdf.bytes = null;
    }
    onProgress(index + 1, 0);
  }
  return out;
}
