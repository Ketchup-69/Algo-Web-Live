/**
 * Scan reader for the free invoice check (CLAUDE.md §2, second exception).
 *
 * The browser renders one page of a scanned PDF to a JPEG and posts it to
 * /api/scan-text. This service sends the image to Ollama's cloud API, which
 * reads the text, and returns the lines. Nothing is written to disk and
 * nothing is logged except the outcome and timing, never the image or text.
 *
 * Node 22, no dependencies. Configuration comes from the environment
 * (systemd loads it from /etc/algomotive/ollama.env, readable by root only):
 *   OLLAMA_API_KEY   required
 *   OLLAMA_MODEL     a vision model on Ollama's cloud (default below)
 *   PORT             default 8787, bound to 127.0.0.1 only; nginx is in front
 */

import { createServer } from "node:http";

const KEY = process.env.OLLAMA_API_KEY ?? "";
const MODEL = process.env.OLLAMA_MODEL || "qwen3-vl:235b-instruct";
const PORT = Number(process.env.PORT) || 8787;
const API = "https://ollama.com/api/chat";

/** One page image at most; nginx enforces the same limit first. */
const MAX_BYTES = 4 * 1024 * 1024;
/** The server has two cores: queue the rest rather than run them at once. */
const MAX_ACTIVE = 2;
const MAX_QUEUED = 8;
const UPSTREAM_TIMEOUT_MS = 90_000;

const PROMPT = [
  "This image is one page of a scanned invoice.",
  "Transcribe all printed text on the page exactly as it appears, line by line, top to bottom.",
  "Keep each table row on one line, with cells in left-to-right order separated by two spaces.",
  "Copy numbers, TRNs, dates, invoice numbers and amounts character for character.",
  "Output only the transcribed text: no commentary, no Markdown, no translation.",
  "If the page has no readable text, output nothing.",
].join(" ");

let active = 0;
const waiting = [];
const slot = () =>
  new Promise((resolve, reject) => {
    if (active < MAX_ACTIVE) return resolve(active++);
    if (waiting.length >= MAX_QUEUED) return reject(new Error("busy"));
    waiting.push(() => resolve(active++));
  });
const release = () => {
  active--;
  waiting.shift()?.();
};

const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw Object.assign(new Error("too-large"), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readText(image) {
  const response = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      options: { temperature: 0 },
      messages: [{ role: "user", content: PROMPT, images: [image.toString("base64")] }],
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!response.ok) throw Object.assign(new Error(`upstream ${response.status}`), { status: 502 });
  const data = await response.json();
  const text = String(data?.message?.content ?? "")
    // Some models wrap the answer in a code fence despite the prompt.
    .replace(/^```[a-z]*\n?|\n?```$/g, "");
  return text
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim() !== "");
}

const server = createServer(async (req, res) => {
  const started = Date.now();
  const log = (outcome) => console.log(`${outcome} ${Date.now() - started}ms`);

  if (req.method !== "POST" || req.url !== "/api/scan-text") return send(res, 404, { error: "not-found" });
  try {
    // Read the body before any answer, so the proxy's upload is never cut off.
    const image = await readBody(req);
    if (!KEY) {
      log("no-key");
      return send(res, 503, { error: "unavailable" });
    }
    if (!isJpeg(image)) {
      log("not-jpeg");
      return send(res, 415, { error: "jpeg-only" });
    }
    await slot();
    try {
      const lines = await readText(image);
      log(`ok ${lines.length} lines`);
      send(res, 200, { lines });
    } finally {
      release();
    }
  } catch (error) {
    const status = error.message === "busy" ? 503 : (error.status ?? 502);
    log(`failed ${status} ${error.name === "TimeoutError" ? "timeout" : error.message}`);
    if (!res.headersSent) send(res, status, { error: status === 413 ? "too-large" : "unavailable" });
  }
});

server.requestTimeout = UPSTREAM_TIMEOUT_MS + 15_000;
server.listen(PORT, "127.0.0.1", () => console.log(`scan reader on 127.0.0.1:${PORT}, model ${MODEL}${KEY ? "" : ", NO KEY SET"}`));
