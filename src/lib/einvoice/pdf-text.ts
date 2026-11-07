/**
 * Reads the text out of PDF invoices in the browser, for pdf-check.ts. The
 * PDF library is loaded only when a visitor chooses a PDF or a ZIP, so the
 * page itself stays light. Files are read from memory, and each document is
 * destroyed as soon as its text is out, so no copy is kept after the check
 * (einvoice/SPEC.md §3A).
 *
 * The one exception: a PDF with no text (a scan) is read only if the visitor
 * ticks the option to read scans. Its pages are then drawn as images here and
 * sent one at a time to this site's scan reader (CLAUDE.md §2), which returns
 * their text. Nothing else leaves the browser.
 */

import { groupLines, type PdfFile, type TextItem } from "./pdf-check";
import { unzipBytes } from "./read-file";

/** Limits that keep a browser tab responsive. */
export const PDF_LIMITS = { files: 200, fileBytes: 100 * 1024 * 1024, zipBytes: 100 * 1024 * 1024 };

/** Scans: pages read per file, the image size sent, and the server's cap. */
const SCAN = { pages: 5, width: 1600, maxScale: 2.5, quality: 0.85, maxBytes: 4 * 1024 * 1024 };
const SCAN_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/scan-text`;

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

/** One page drawn as a JPEG, sized for reading and kept under the server's cap. */
async function pageImage(page: Awaited<ReturnType<Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>["getPage"]>>): Promise<Blob | null> {
  const scale = Math.min(SCAN.maxScale, SCAN.width / page.getViewport({ scale: 1 }).width);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext("2d");
  if (!context) return null;
  // White under the page: a transparent area would turn black in a JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  for (const quality of [SCAN.quality, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= SCAN.maxBytes) {
      canvas.width = canvas.height = 0;
      return blob;
    }
  }
  canvas.width = canvas.height = 0;
  return null;
}

/** The text of one scanned page, from the scan reader; null if it could not be read. */
async function scanText(image: Blob): Promise<string[] | null> {
  try {
    const response = await fetch(SCAN_URL, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: image });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    const lines = (data as { lines?: unknown }).lines;
    return Array.isArray(lines) ? lines.filter((line): line is string => typeof line === "string") : null;
  } catch {
    return null;
  }
}

/**
 * Text lines from every page, for pdf-check.ts. A PDF with no text is
 * "image-only", unless `readScans` is set and the scan reader returns its text.
 */
export async function pdfText(
  bytes: Uint8Array,
  onPage?: (done: number, pages: number) => void,
  readScans = false,
): Promise<{ lines: string[]; scanned: boolean } | "image-only"> {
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
    if (lines.join("").trim() !== "") return { lines, scanned: false };
    if (!readScans) return "image-only";

    const pages = Math.min(doc.numPages, SCAN.pages);
    const scanned: string[] = [];
    for (let number = 1; number <= pages; number++) {
      const image = await pageImage(await doc.getPage(number));
      const text = image && (await scanText(image));
      if (!text) return "image-only";
      scanned.push(...text);
      onPage?.(number, pages);
    }
    return scanned.join("").trim() === "" ? "image-only" : { lines: scanned, scanned: true };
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
  readScans = false,
): Promise<PdfFile[]> {
  const out: PdfFile[] = [];
  for (const [index, pdf] of pdfs.entries()) {
    if (!pdf.bytes) out.push({ name: pdf.name, lines: null, error: "unreadable" });
    else {
      try {
        const text = await pdfText(pdf.bytes, (page, pages) => onProgress(index, page / pages), readScans);
        out.push(
          text === "image-only"
            ? { name: pdf.name, lines: null, error: "image-only" }
            : { name: pdf.name, lines: text.lines, scanned: text.scanned },
        );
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
