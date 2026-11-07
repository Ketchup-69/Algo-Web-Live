# SPEC: AI-assisted UAE e-invoicing onboarding tool

Version 0.3 · November 2026 · Status: ready to build. Build the public website (W1) first, then M0 onward.

Changes in 0.3: vendor names removed; the public website becomes `/einvoice` on the main Algomotive site (static, no server code), with the CRM handling the callback form, spam protection, lead storage and Book a demo; LLM and other secrets come from a gitignored `.env` file.

This spec is the source of truth for the build. Work through the milestones in section 16 in order. When something is unclear, check "Open questions" (section 18) and ask rather than guess.

---

## 1. Purpose

We help UAE SMEs move from spreadsheets and accounting software to mandatory structured e-invoicing (Peppol, PINT AE format, sent through an Accredited Service Provider, or ASP). Most of the work is cleaning and mapping a customer's invoice data. This tool automates that work so one onboarding specialist can handle many more customers.

**Phase 1 is an internal tool** used by our own team. Customers do not log in until Phase 2.

Where it lives: the public pages (W1) are part of the main site at `https://www.algomotiveai.com/einvoice` (§3A). The internal tool (M0 onward) needs a server, a database and customer invoice data, so it cannot run on the main site's static host or sit in its public repo; its home is open question 8 (§18).

### Goals

- Take a customer's invoice export and produce a cleaned, validated dataset ready to load into an ASP, in hours instead of days.
- Explain every problem in plain English with a concrete suggested fix.
- Use an AI agent to suggest column mappings and fixes, while deterministic code does all validation and all money calculations.
- Keep customer invoice data private by default.

### Non-goals (for now)

- We are not an ASP. We never transmit invoices to the Peppol network or the FTA.
- No accounting features (ledgers, payments, VAT returns).
- No automatic changes to amounts, rates or TRNs without a human approving them.

---

## 2. Users

| User | Phase | What they do |
| --- | --- | --- |
| Operator (founder or onboarding specialist) | 1 | Creates customer engagements, uploads files, reviews issues, approves fixes, exports results |
| Admin (founder) | 1 | Manages operators, settings, retention, AI usage |
| Customer contact | 2 | Uploads files, answers questions on flagged rows, downloads reports |
| Website visitor (prospect) | W1 | Checks readiness, runs a free check in the browser, requests a callback or books a demo (`/einvoice` on the main site) |

---

## 3. Core workflow

1. Operator creates a **Customer** and an **Engagement** (one onboarding project).
2. Operator uploads one or more **invoice exports** (XLSX, XLS, CSV).
3. System parses the file, finds the header row and proposes a **column mapping** (rules first, then the mapping agent for anything unmatched).
4. Operator confirms or edits the mapping. Mappings are saved per customer and reused on later uploads.
5. System **normalizes** values (dates, TRNs, numbers, VAT rates, currency) and **groups lines into invoices**.
6. The **rules engine** validates every line and invoice and produces **Issues**.
7. The **fix agent** proposes **Fixes** for issue clusters (for example "these 40 rows have the same buyer with a missing TRN; the TRN appears on 12 other rows for that buyer").
8. Operator reviews fixes in bulk or one by one: approve, edit or reject. Approved fixes are applied to a new **dataset version**; the original upload is never modified.
9. Rules run again on the new version. Repeat until ready.
10. Operator exports: cleaned XLSX/CSV, issue report, PINT AE-aligned JSON (draft), and a plain-English customer summary written by the summary agent.

Everything in steps 3 to 10 is recorded in an **audit log**.

---

## 3A. Public website and lead capture (milestone W1)

Public pages about UAE e-invoicing, part of the main Algomotive site at `https://www.algomotiveai.com/einvoice`. Their job is inbound leads: people searching for help with UAE e-invoicing find us, try a free tool, and leave their contact details or book a demo.

They are built in the main site's repo (Algo-Web-Live) with its stack, design system, components and rules. The main site's `CLAUDE.md` wins on anything this section does not cover. In short:

- Static export only. No server code: no API routes, no serverless functions, no server-side verification.
- All copy lives in a typed content file (`src/content/einvoice.ts`); components hold no strings.
- No vendor names anywhere: copy, alt text, metadata, code comments, commit messages. Write "accounting software" or "spreadsheets", never a product name.
- No pricing, no invented metrics, no testimonials, no claim of certification or compliance.
- The repo is public: no secrets, no invoice data, no customer data.

### Pages

| Page | Content |
| --- | --- |
| `/einvoice` | One-line promise ("We get UAE SMEs e-invoicing ready"), the three-step process, who it's for, callback form, Book a demo |
| `/einvoice/readiness` | The readiness checker (deadlines, actions, penalty estimate), ending with the callback form and Book a demo |
| `/einvoice/free-check` | The invoice data checker running fully in the browser (no upload, no network request carrying invoice data, no AI), ending with the callback form and Book a demo. Accepts one CSV or XLSX file of invoice lines, or PDF invoices (several PDFs, or ZIPs of PDFs). PDFs are read by their text layer and checked for the tax invoice essentials (title, TRNs, number, date, customer, subtotal + VAT = total); scanned image-only PDFs are reported, or, if the visitor ticks the option to read scans, their pages are sent through the site's own server to a cloud AI service that returns the text (owner decision, 7 Nov 2026; CLAUDE.md §2). Nothing else leaves the browser. Files are cleared from the page once read. When invoices have errors, the results show a penalty estimate: invoices with errors per month × the per-invoice penalty for invoices not issued electronically, capped per month, from the same figures as the readiness check, labelled as an estimate and not tax advice |
| `/einvoice/guides/<slug>` | Short articles for specific searches, e.g. "UAE e-invoicing with spreadsheet invoices", "UAE e-invoicing for users of desktop accounting software". No product names |

Shared with the main site, not rebuilt: `/privacy` (add a short section on the e-invoicing callback form and the readiness summary it carries), `/contact`, header, footer, the Book a demo dialog and the 404 page. There is no separate thanks page; the form shows its success message in place.

### Callback form

The form is an embedded CRM form, the same kind the main site's `/contact` page uses, and is rendered with the same site component. The owner creates a separate e-invoicing form in the CRM and supplies its form ID (public by design). Until then the page shows the component's fallback (email sales@algomotiveai.com), marked `PLACEHOLDER`.

Fields, set up in the CRM:

| Field | Rules |
| --- | --- |
| Name | Required, 2–80 characters |
| Work email | Required, valid email format |
| Phone | Required. Accepts UAE (`05X XXX XXXX`, `+971 5X XXX XXXX`) and international numbers (CRM phone validation) |
| Company name | Optional |
| Best time to call | Optional: Morning, Afternoon, Evening |
| Message | Optional, max 500 characters |
| Consent | Required checkbox: "I agree to be contacted about my enquiry. See our privacy notice." |
| Hidden | Source page and UTM parameters (the CRM records these), readiness result summary if the visitor came from the checker (no invoice data, ever) |

Behaviour:

- Validation, error messages and the success message are CRM form settings, styled to the site's tokens as far as the CRM allows.
- Lead storage and the new-lead notification email are CRM settings. Leads never pass through a server of ours.
- The CRM script loads only on pages that show the form, and after the visitor's cookie choice allows it, as on `/contact`.
- If the script cannot load, the component's fallback shows the sales email address.
- Never collect invoice data in this form.

### Spam protection

Spam protection is a CRM form setting, not our code. The owner switches on the CRM's CAPTCHA option for this form. A hidden honeypot field and a per-visitor rate limit are only possible if the CRM offers them; record what it offers and what it does not. Without a server we cannot score or quarantine submissions ourselves.

### Book a demo

Use the main site's existing Book a demo button and dialog (the CRM's scheduling page, set by `NEXT_PUBLIC_MEETINGS_URL`). It is already in the header; also place it after every form and every tool result. Prefilling name and email after a form submission is optional, and only if the scheduling page supports it.

No chat button and no phone number on the site (main site rule).

### Analytics

None while the site is a demo. Analytics (one tool, with a cookie banner) are added when the main site moves to the real domain. Then record page views, tool completions, form submissions and Book a demo clicks.

### SEO

- Every page is static HTML; no copy appears only after JavaScript runs.
- Unique title and meta description per page, Open Graph tags and canonical URLs; the pages are listed in the main site's `sitemap.xml`.
- Schema.org `ProfessionalService` on `/einvoice`, `Article` on guides, `FAQPage` where a page has FAQs.
- Indexing follows the main site's build setting (the demo build is noindex).
- Lighthouse floor (main site): 95+ performance, 100 accessibility, 100 SEO (SEO scores lower while the demo is noindex).

### Hosting

Deployed with the main site; there is no separate host. The base path comes from the main site's `NEXT_PUBLIC_BASE_PATH`.

---

## 4. Architecture

```
Browser (React SPA)
   │  HTTPS, session cookie
   ▼
API server (Node, TypeScript, Fastify)
   ├── Parser service        (SheetJS)            – deterministic
   ├── Normalizer            (pure functions)     – deterministic
   ├── Rules engine          (pure functions)     – deterministic
   ├── Agent runtime         (harness, see §7)    – LLM, tool-calling
   │      └── LLM provider layer → hosted model, swappable
   ├── Export service        (CSV, XLSX, JSON)
   ├── Job queue             (pg-boss on Postgres)
   └── Audit logger
   ▼
PostgreSQL (data, jobs, audit)    Object storage (uploads, exports)
```

**Principles**

- **Deterministic core, AI at the edges.** Parsing, normalizing, validating, totals and VAT maths are plain code with tests. The LLM only suggests mappings, proposes fixes as structured data, and writes summaries.
- **Immutable inputs, versioned outputs.** Uploads are stored as received. Every applied set of fixes creates a new dataset version.
- **Human approval for anything that changes meaning.** The agent can propose; only an operator can approve.
- **Provider-agnostic LLM layer.** A hosted model set in config is the default; swapping providers must be a config change.

### Tech stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Language | TypeScript (strict) everywhere | Node 20 LTS or later |
| API | Fastify, zod for validation | OpenAPI generated from zod schemas |
| Frontend | React + Vite, TanStack Query, TanStack Table | Large tables must virtualize |
| Database | PostgreSQL 16, Drizzle ORM | Migrations checked in |
| Jobs | pg-boss | Parsing, validation and agent runs are background jobs |
| Files | Object storage | Prefer a UAE region for data residency |
| Spreadsheets | SheetJS (xlsx) | Read and write |
| Auth | Session cookies; company single sign-on for staff | Phase 2 adds email magic links for customers |
| Tests | Vitest, Playwright | See §14 |
| Monorepo | pnpm workspaces | See §15 |

---

## 5. Data model

All tables have `id` (uuid), `created_at`, `updated_at`. All customer-owned rows carry `customer_id` and every query must filter by it (see §11).

| Entity | Key fields | Notes |
| --- | --- | --- |
| `users` | email, name, role (`admin`, `operator`, `customer`), customer_id (nullable) | Staff have no customer_id |
| `customers` | legal_name, trading_name, seller_trn, emirate, contact_email, notes | One per client business |
| `engagements` | customer_id, name, status (`open`, `ready`, `closed`), target_go_live_date, asp_name | One onboarding project |
| `uploads` | engagement_id, original_filename, storage_key, sha256, size_bytes, sheet_name, header_row_index, row_count, status | Original file never changes |
| `column_mappings` | customer_id, source_signature (hash of sorted headers), mapping (jsonb: field → column index or null), confirmed_by, confirmed_at | Reused when headers match |
| `datasets` | upload_id, version (int), parent_version, created_by, reason | Version 1 = normalized raw |
| `invoice_lines` | dataset_id, source_row, invoice_key, normalized fields (see §6), raw (jsonb) | One per spreadsheet row |
| `invoices` | dataset_id, invoice_key, invoice_number, issue_date, doc_type, buyer fields, totals | Built by grouping lines |
| `issues` | dataset_id, rule_id, severity (`error`, `warning`, `info`), scope (`line`, `invoice`, `file`), line_id / invoice_id, field, message, suggestion, cluster_key | Recomputed on each version |
| `fixes` | dataset_id, source (`agent`, `operator`, `rule`), issue_ids[], operations (jsonb, see §8.3), rationale, confidence, status (`proposed`, `approved`, `rejected`, `applied`), decided_by, decided_at | |
| `agent_runs` | engagement_id, agent (`mapping`, `fix`, `summary`), model, provider, input_tokens, output_tokens, cost_estimate, status, steps (jsonb, redacted), started_at, ended_at | Never stores raw invoice data unless the privacy mode allows it |
| `exports` | dataset_id, kind (`csv`, `xlsx`, `pint_ae_json`, `issues_csv`, `summary_md`), storage_key, created_by | |
| `audit_log` | actor_id, customer_id, action, entity, entity_id, before (jsonb), after (jsonb), at | Append-only |
| `settings` | key, value (jsonb) | Retention days, AI privacy mode, model name |

---

## 6. Canonical invoice fields

The normalizer maps every row onto these fields. Field keys are stable identifiers used in code, mappings and rules.

| Key | Label | Type | Required (Phase 1 rules) |
| --- | --- | --- | --- |
| `doc_type` | Document type | enum `invoice` / `credit_note` | Defaults to `invoice` |
| `invoice_number` | Invoice number | string | Yes |
| `issue_date` | Invoice date | date (ISO) | Yes |
| `original_invoice_number` | Original invoice (credit notes) | string | Yes when `credit_note` |
| `seller_trn` | Seller TRN | string, 15 digits | Yes |
| `seller_name` | Seller name | string | From customer record if missing |
| `buyer_name` | Buyer name | string | Yes |
| `buyer_trn` | Buyer TRN | string, 15 digits | Warning if missing on B2B |
| `buyer_address` | Buyer address | string | Warning if missing |
| `buyer_country` | Buyer country code | ISO 3166-1 alpha-2 | Default `AE` |
| `line_description` | Item description | string | Yes |
| `quantity` | Quantity | decimal | Yes |
| `unit_code` | Unit of measure | string | Info if missing |
| `unit_price` | Unit price excl. VAT | decimal | Yes |
| `line_discount` | Line discount | decimal | Optional |
| `line_net_amount` | Line amount excl. VAT | decimal | Yes |
| `vat_category` | VAT category | enum `standard`, `zero`, `exempt`, `out_of_scope` | Yes |
| `vat_rate` | VAT rate % | decimal (5 or 0) | Yes for standard / zero |
| `vat_amount` | VAT amount | decimal | Yes |
| `currency` | Currency | ISO 4217 | Default `AED` |
| `fx_rate_to_aed` | Exchange rate | decimal | Required when currency ≠ AED |
| `payment_due_date` | Due date | date | Optional |
| `po_reference` | Purchase order reference | string | Optional |

> **TODO before Phase 1 sign-off:** align this list and the rules in §8 with the official PINT AE data dictionary and Ministry of Finance e-invoicing guidelines. Add every mandatory PINT AE field as a canonical field and a rule. Store the source document version in `rules/SOURCES.md`.

**Money:** use a decimal library (decimal.js); never JavaScript floats for amounts. Round to 2 decimals half-up only when comparing or exporting.

---

## 7. Agent harness and LLM layer

### 7.1 LLM provider interface

```ts
interface LLMProvider {
  name: string;
  chat(req: {
    model: string;
    messages: { role: "system" | "user" | "assistant" | "tool"; content: string; tool_name?: string }[];
    tools?: ToolSpec[];          // JSON-schema tool definitions
    format?: "json" | JSONSchema; // structured output when supported
    temperature?: number;
    maxTokens?: number;
    signal?: AbortSignal;
  }): Promise<{
    message: { content: string; tool_calls?: { name: string; arguments: unknown }[] };
    usage?: { input_tokens: number; output_tokens: number };
    raw: unknown;
  }>;
}
```

**Default implementation: `HostedLLMProvider`**

- Base URL from env `LLM_HOST`, the provider's chat endpoint, header `Authorization: Bearer ${LLM_API_KEY}` (key read from `.env`, see §17), no streaming.
- Model from env `LLM_MODEL`. **Verify the exact name in the provider's catalog**; do not hard-code it elsewhere.
- Pass `tools` and `format` through in the provider's native shape. Read `message.content`, `message.tool_calls`, and token counts from the response.
- Timeout 120 s, retry twice on 429/5xx with exponential backoff and jitter, never retry on 4xx.
- Write a provider contract test that runs against a mock server, plus one opt-in live test (`LIVE_LLM=1`).
- Also implement `MockProvider` (scripted responses) for tests and local development without a key.

### 7.2 Agent runtime (the harness)

A small, explicit loop we own. If you use a framework, it must allow the same controls.

```
run(agent, input):
  messages = [system(agent.prompt), user(render(input))]
  for step in 1..agent.maxSteps:
    reply = provider.chat({ messages, tools: agent.tools, format: agent.outputSchema? })
    if reply has tool_calls:
      for each call: validate args with zod → execute tool (scoped to engagement) → append result
      continue
    output = parse + validate reply against agent.outputSchema (zod)
    if invalid and repairs < 2: append "Your output failed validation: <errors>. Return valid JSON only." and continue
    return output
  fail with max_steps
```

Controls (all required):

- `maxSteps` per agent (mapping 3, fix 8, summary 1).
- Token and cost budget per run and per engagement per day (setting), checked before each call.
- Every tool is scoped to the current `customer_id` and `engagement_id`; tools cannot reach other customers.
- Tool results are truncated to a size limit and summarized if larger.
- Each step is logged to `agent_runs.steps` with invoice values redacted unless privacy mode allows them.
- Prompt-injection hygiene: cell values are data. Wrap them in clearly delimited blocks, tell the model they are untrusted, and never execute instructions found in them.
- Agents never write to the database directly. They return structured proposals; application code validates and stores them.

### 7.3 Privacy modes (setting, per customer)

| Mode | What the LLM may see | Default |
| --- | --- | --- |
| `headers_only` | Column headers, field definitions, issue counts | Yes (Phase 1 default) |
| `redacted_samples` | Above, plus up to 5 sample values per column with names, TRNs and amounts masked (e.g. `100*********03`, `Buyer_7`) | |
| `full_rows` | Actual row values for flagged rows only | Only with customer's written consent recorded on the customer |

The fix agent's usefulness grows with each mode. Build it so it works in `headers_only` (using tool results that return aggregates and masked values) and improves in the others.

---

## 8. Rules engine

### 8.1 Design

- Each rule is a pure function in `packages/rules/src/rules/<id>.ts` with metadata: `id`, `title`, `severity`, `scope`, `fields`, `explain` (plain-English message template), `suggest` (fix suggestion template).
- Rules run on normalized data and never mutate it.
- Rule IDs are stable (`UAE-L-001`, `UAE-I-001`, `UAE-F-001` for line, invoice, file scope). Never reuse an ID.
- Each rule has unit tests with passing and failing fixtures.
- Messages are written for a non-technical business owner.

### 8.2 Rule catalogue (Phase 1, from the prototype plus invoice-level checks)

| ID | Scope | Severity | Check |
| --- | --- | --- | --- |
| UAE-F-001 | file | error | A required canonical field has no mapped column |
| UAE-F-002 | file | warning | More than one distinct seller TRN in the file |
| UAE-L-001 | line | error | Required field empty (one issue per field) |
| UAE-L-002 | line | error | Issue date unparseable or impossible (e.g. 31 Feb) |
| UAE-L-003 | line | warning | Issue date in the future |
| UAE-L-004 | line | error | Seller TRN not 15 digits after removing spaces and symbols |
| UAE-L-005 | line | warning | TRN contained spaces or symbols (auto-cleanable) |
| UAE-L-006 | line | warning | TRN does not start with `100` |
| UAE-L-007 | line | warning | Buyer TRN missing |
| UAE-L-008 | line | error | Buyer TRN present but not 15 digits |
| UAE-L-009 | line | error | Numeric field not a number |
| UAE-L-010 | line | error | `line_net_amount` ≠ `quantity × unit_price − line_discount` (tolerance max(0.05, 0.5%)) |
| UAE-L-011 | line | error | VAT rate not a valid UAE rate for its category |
| UAE-L-012 | line | error | `vat_amount` ≠ `line_net_amount × vat_rate` (tolerance 0.05) |
| UAE-L-013 | line | warning | Negative quantity or amount on a document that is not a credit note |
| UAE-L-014 | line | warning | Currency not AED |
| UAE-L-015 | line | error | Currency not AED and no exchange rate |
| UAE-I-001 | invoice | error | Same invoice number used with different dates or buyers |
| UAE-I-002 | invoice | error | Lines of one invoice disagree on currency, buyer or seller |
| UAE-I-003 | invoice | error | Credit note without an original invoice reference |
| UAE-I-004 | invoice | warning | Credit note references an invoice not in the dataset |
| UAE-I-005 | invoice | warning | Invoice has zero total |
| UAE-I-006 | invoice | info | Gaps in a numeric invoice sequence |

Add the PINT AE mandatory-field rules from the TODO in §6 as `UAE-P-xxx`.

### 8.3 Fix operations (what a fix is allowed to do)

A fix is a list of typed operations. Application code applies them; the agent only proposes them.

```ts
type FixOp =
  | { op: "set_field"; line_ids: string[]; field: CanonicalField; value: string }
  | { op: "clean_trn"; line_ids: string[]; field: "seller_trn" | "buyer_trn" }      // strip non-digits
  | { op: "normalize_date"; line_ids: string[]; from_format: string }
  | { op: "recalc_vat"; line_ids: string[] }                                         // vat_amount = net × rate
  | { op: "set_doc_type"; invoice_keys: string[]; value: "invoice" | "credit_note" }
  | { op: "renumber_invoice"; invoice_key: string; new_number: string }
  | { op: "fill_from_master"; line_ids: string[]; field: "buyer_trn" | "buyer_address"; source: "same_buyer_other_rows" | "customer_master" };
```

Rules:

- `set_field` on money or rate fields and `recalc_vat` always require operator approval, individually or in bulk, never auto-applied.
- `clean_trn` and `normalize_date` may be marked `safe` and approved in one click for a whole cluster.
- Every applied fix writes an audit entry with before and after values.

---

## 9. Agents

### 9.1 Mapping agent

- **Trigger:** after parsing, for any canonical field the rule-based matcher could not map, or on operator request.
- **Input:** headers with index, canonical field definitions, rule-based matches so far, and (if privacy mode allows) masked sample values.
- **Tools:** none needed in `headers_only`; `get_column_profile(column_index)` (returns type guess, % empty, distinct count, masked samples) in other modes.
- **Output schema:** `{ mappings: { field: CanonicalField, column_index: number | null, confidence: number, reason: string }[] }`.
- **Guards:** each column used once; VAT columns never mapped to price or net amount; low confidence (< 0.6) shown as a suggestion, not pre-selected.

### 9.2 Fix agent

- **Trigger:** operator clicks "Suggest fixes" on an issue cluster or the whole dataset.
- **Input:** issue clusters (rule_id, field, count, sample masked rows per privacy mode), customer master data summary.
- **Tools:**
  - `list_issue_clusters()` → clusters with counts
  - `get_rows(cluster_key, limit)` → rows, masked per privacy mode
  - `find_values(field, where)` → e.g. other TRNs seen for the same buyer name (aggregated, masked if required)
  - `get_customer_master(field)` → known buyer TRNs and addresses saved for this customer
  - `explain_rule(rule_id)` → rule text and examples
- **Output schema:** `{ fixes: { issue_cluster: string, operations: FixOp[], rationale: string, confidence: number, needs_customer_input: boolean, question_for_customer?: string }[] }`.
- **Guards:** validate every operation against §8.3; reject operations on rows outside the cluster; if the agent cannot fix something from data, it must produce `needs_customer_input` with a clear question instead of guessing.

### 9.3 Summary agent

- **Trigger:** export step or operator request.
- **Input:** counts only (lines, invoices, issues by rule and severity, fixes applied, remaining blockers).
- **Output:** markdown under 200 words for the customer: overall result, top three actions, next step. No numbers that are not in the input (check with a post-validation that every number in the text appears in the input).

### 9.4 Prompts

Store prompts as versioned files in `packages/agents/prompts/<agent>.v<n>.md`. Record the prompt version on every `agent_runs` row.

---

## 10. API (v1)

All under `/api/v1`, JSON, zod-validated, OpenAPI at `/api/docs`. Long operations return a `job_id`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/sso` | Staff sign-in |
| GET/POST | `/customers` | List, create |
| GET/PATCH | `/customers/:id` | Read, update (incl. privacy mode) |
| GET/POST | `/customers/:id/engagements` | List, create |
| POST | `/engagements/:id/uploads` | Upload a file (multipart, 25 MB max) → job |
| GET | `/uploads/:id` | Status, detected header row, sheet list |
| GET/PUT | `/uploads/:id/mapping` | Proposed mapping; confirm mapping → normalize + validate job |
| POST | `/uploads/:id/mapping/suggest` | Run mapping agent → job |
| GET | `/datasets/:id/summary` | Readiness %, counts by severity and rule |
| GET | `/datasets/:id/issues` | Filter by rule, severity, field, cluster; paginated |
| GET | `/datasets/:id/lines` | Paginated, filterable, with issue flags |
| POST | `/datasets/:id/fixes/suggest` | Run fix agent (optionally on one cluster) → job |
| GET | `/datasets/:id/fixes` | Proposed and decided fixes |
| POST | `/fixes/:id/decision` | Approve, edit-and-approve, reject |
| POST | `/datasets/:id/apply` | Apply approved fixes → new dataset version + revalidate |
| POST | `/datasets/:id/exports` | Create an export of a given kind → job |
| GET | `/exports/:id/download` | Signed URL |
| GET | `/jobs/:id` | Job status and result |
| GET | `/audit?customer_id=` | Admin only |

---

## 11. Security and privacy

- **Tenancy:** every customer-owned query filters by `customer_id`. Enforce with a repository layer plus PostgreSQL row-level security as a second line. Write tests that try cross-customer access and must fail.
- **Auth:** staff via single sign-on restricted to our company domain (env `ALLOWED_SSO_DOMAIN`). Sessions are httpOnly, secure, SameSite=Lax cookies. CSRF token on state-changing requests.
- **Roles:** `admin` > `operator`; `customer` (Phase 2) sees only their own engagements.
- **Secrets:** a gitignored `.env` file in development, the host's secret store in production (§17). Never commit, log or expose `LLM_API_KEY` or any secret.
- **Uploads:** validate type by content, not extension; 25 MB limit; reject macros (`.xlsm`); parse in a worker with a time limit.
- **Encryption:** TLS everywhere; storage and database encryption at rest.
- **Retention:** uploads, datasets and exports are deleted after `retention_days` (default 90) after engagement close; a nightly job enforces it and logs deletions.
- **AI data:** follow the privacy mode (§7.3). Record in `agent_runs` which mode was used. Review the LLM provider's data-use terms before enabling `full_rows`.
- **Audit:** append-only `audit_log` for sign-ins, uploads, mapping confirmations, fix decisions, applies, exports and deletions.
- **Public form:** the CRM's embedded form with its CAPTCHA setting (§3A). Website leads live in the CRM, not in this tool's database.
- **Lead data:** held in the CRM; retention and deletion requests follow the main site's privacy notice.
- **Compliance note:** the UAE Personal Data Protection Law may apply to buyer contact details. Keep personal data to what is needed and document processing in `docs/privacy.md`.

---

## 12. User interface (Phase 1)

| Screen | Key elements |
| --- | --- |
| Customers | List with engagement status and readiness %, create customer |
| Engagement | Uploads, dataset versions, readiness trend, go-live date, export buttons |
| Upload and mapping | File drop, sheet picker, header row picker, mapping grid (canonical field → column, sample masked values, confidence), "Suggest with AI", "Confirm mapping" |
| Results | Readiness %, counts by severity, issue clusters (rule, field, count), virtualized lines table with issue badges, filters |
| Fix review | Proposed fixes grouped by cluster, before/after preview, rationale, confidence, approve all safe, approve, edit, reject, "needs customer input" list |
| Export | Choose formats, preview customer summary, download |
| Settings (admin) | Operators, retention days, default privacy mode, model name, AI budget |

UX rules: plain English, no rule IDs in customer-facing text, every error says how to fix it, keyboard accessible, works at 1280 px and on a tablet.

---

## 13. Non-functional requirements

| Requirement | Target |
| --- | --- |
| Parse + normalize + validate | 50,000 rows in under 30 s on a standard server |
| Lines table | Smooth scrolling with 50,000 rows (virtualized) |
| Agent latency | Mapping under 20 s; fix suggestions under 90 s per cluster |
| Availability | Business hours, single region; daily database backups, 30-day retention |
| Observability | Structured JSON logs, request IDs, job metrics, LLM tokens and cost per engagement |
| Languages | English in Phase 1; strings externalized for Arabic later |

---

## 14. Testing and evaluation

- **Rules:** unit tests for every rule with pass and fail fixtures. 100% of rules covered.
- **Normalizer:** property tests for dates, numbers and TRNs (many formats: `03/11/2026`, `2026-11-03`, `3-Nov-26`, spreadsheet date serials, `AED 1,200.50`, `(150.00)`).
- **Golden files:** `fixtures/exports/*.xlsx` with expected issues JSON; CI fails on any unexpected change.
- **Agents:** an eval set in `evals/` with at least 20 anonymized or synthetic exports (common accounting packages, hand-made spreadsheets). Measure mapping accuracy (target ≥ 95% of fields correct), fix precision (≥ 90% of approved-as-is fixes), and invalid-output rate (< 2%). Run with `pnpm eval`; results saved per model and prompt version so the default model can be compared with others.
- **Security:** tests for cross-customer access, role checks, upload validation.
- **E2E:** Playwright run of the full workflow on the sample file with `MockProvider`.
- **Website:** unit tests for the readiness checker and the free check (with decimal maths); a test that the free check makes no network request carrying invoice data; a check that every `/einvoice` page has its copy in the static HTML; a test that the form fallback shows when the CRM script is blocked; the main site's contrast gate and Lighthouse floor.
- **No real customer data in the repo.** Use the synthetic generator in `tools/fixtures` (fictional companies, fake TRNs that pass format checks).

---

## 15. Repository layout

```
/apps
  /api            Fastify server, routes, jobs, auth
  /web            React SPA (internal tool)
/packages
  /core           canonical fields, types, decimal helpers
  /parser         SheetJS parsing, header detection
  /normalizer     value normalization
  /rules          rule catalogue + engine + SOURCES.md
  /agents         harness, agents, prompts, tools
  /llm            provider interface, HostedLLMProvider, MockProvider
  /exporters      csv, xlsx, pint_ae_json, summary
  /db             drizzle schema, migrations, repositories
/evals            agent eval datasets and runner
/fixtures         synthetic test files
/tools            fixture generator, scripts
/docs             privacy.md, runbook.md, decisions/ (ADRs)
.env              local secrets (gitignored, never committed)
CLAUDE.md         working rules for Claude Code
SPEC.md           this file
```

---

## 16. Milestones (build in this order)

Each milestone ends with tests passing, a short demo note in `docs/demos/`, and a commit.

**W1. Public website and lead capture (build first)**
`/einvoice`, `/einvoice/readiness`, `/einvoice/free-check` and one guide on the main site; e-invoicing CRM form (fallback until the form ID arrives); Book a demo after every form and tool result; privacy notice section; SEO basics; deployed with the main site.
*Done when:* the main site's build (with its contrast gate) passes; a test submission reaches the CRM and triggers its notification; Book a demo opens the scheduling dialog; both tools work at 360 px with no invoice data leaving the browser; the vendor-name scan is clean; Lighthouse meets the main site's floor.

**M0. Skeleton (1–2 days)**
Monorepo, TypeScript strict, lint, Vitest, Postgres via Docker Compose, Drizzle schema for §5, CI.
*Done when:* `pnpm test` and `pnpm lint` pass in CI; `docker compose up` starts API, web and database.

**M1. Parse and normalize (no AI)**
Upload endpoint, storage, parser with header detection, rule-based mapping (port the prototype's matcher), mapping confirm, normalizer, invoice grouping.
*Done when:* the sample file and five synthetic exports parse into the expected normalized JSON (golden tests).

**M2. Rules engine and results UI**
All §8.2 rules, issues API, results screen with clusters and virtualized table, readiness %.
*Done when:* golden issue outputs match; 50,000-row fixture validates in under 30 s.

**M3. LLM layer and mapping agent**
`LLMProvider`, `HostedLLMProvider`, `MockProvider`, harness loop with budgets and logging, mapping agent, privacy modes.
*Done when:* mapping eval ≥ 95% on the eval set with the default model; all tests pass with `MockProvider`; no raw values leave in `headers_only` mode (test asserts on outgoing payloads).

**M4. Fix agent and review flow**
Fix operations, fix agent with tools, review UI, apply → new dataset version, revalidation, audit log.
*Done when:* on the eval set, fix precision ≥ 90%; money and rate changes cannot be applied without approval (tests).

**M5. Exports and summary**
Cleaned CSV/XLSX, issues CSV, PINT AE-aligned JSON draft, summary agent with number check.
*Done when:* exports open cleanly in common spreadsheet software; summary contains no numbers absent from the input.

**M6. Hardening and pilot**
Single sign-on, roles, row-level security, retention job, rate limits, observability, deployment to a UAE-region host, runbook.
*Done when:* security tests pass; we onboard two pilot customers end to end.

**Phase 2 (later):** customer portal, customer questions flow, saved customer master data (buyer TRNs and addresses), connectors (export templates for common accounting packages), rejection explainer agent, incoming invoice agent, Arabic UI.

---

## 17. Configuration

The public pages (W1) need no secrets. They use the main site's existing settings (`NEXT_PUBLIC_BASE_PATH`, `NEXT_PUBLIC_MEETINGS_URL`) and the e-invoicing CRM form ID, which is public and lives in the content file.

The internal tool reads its settings from environment variables. In local development they are loaded from a `.env` file at the tool's root; in production they come from the host's secret store.

- `.env` files are gitignored and never committed. This table is the list of names; the values live only in `.env` or the secret store.
- `LLM_API_KEY` is read from `.env` by `packages/llm` only, and never logged.
- Never give a secret a `NEXT_PUBLIC_` prefix or read it in the public site's code: those values are compiled into the public pages.
- On start, the API checks that every required variable is set and stops with a plain error naming the missing ones (names only, never values).

| Env var | Example | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://…` | Database |
| `STORAGE_BUCKET`, `STORAGE_REGION` | `einv-uploads`, `<uae-region>` | File storage |
| `LLM_PROVIDER` | `hosted` / `mock` | Provider switch |
| `LLM_HOST` | `https://<provider-host>` | LLM endpoint |
| `LLM_API_KEY` | (secret, in `.env`) | LLM key |
| `LLM_MODEL` | `<model-name>` | Verify in the provider's catalog |
| `AI_DAILY_BUDGET_USD` | `10` | Spend cap per day |
| `ALLOWED_SSO_DOMAIN` | your company domain | Staff sign-in |
| `SESSION_SECRET` | (secret, in `.env`) | Cookies |
| `RETENTION_DAYS` | `90` | Data retention |

---

## 18. Open questions

1. Exact PINT AE mandatory fields and code lists (VAT categories, units, document types). Needed before M2 sign-off.
2. Which ASP(s) will pilot customers use, and what import format do they accept (their own CSV template, UBL XML, API)? This decides the M5 export formats.
3. Exact model name and context limits with the chosen LLM provider; whether its `tools` and `format` support is reliable enough, or whether we fall back to JSON-in-text parsing.
4. The LLM provider's data-use and retention terms, and whether any processing outside the UAE is acceptable to customers.
5. Hosting choice and region for production.
6. Website: the e-invoicing CRM form ID, who receives its notifications, and which spam settings the CRM offers (CAPTCHA, honeypot, rate limit).
7. Website: the source of the existing readiness checker and invoice data checker (prototype), to port into the main site.
8. Where the internal tool (M0 onward) is built and hosted: it cannot live in the main site's public, static repo.

---

## 19. Glossary

- **ASP:** Accredited Service Provider, approved by the UAE Ministry of Finance to exchange e-invoices.
- **Peppol:** the network used to exchange e-invoices.
- **PINT AE:** the UAE's e-invoice data format on Peppol.
- **TRN:** Tax Registration Number, 15 digits.
- **Engagement:** one onboarding project for one customer.
- **Cluster:** a group of issues with the same rule and field that can be fixed together.

