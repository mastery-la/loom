# Loom Game Plan: Agent-Native Blood CMS/CRM + Cloudflare Stack + Airtable Port

This document locks in the roadmap to evolve Loom from its current single-Worker Blood CMS foundation into an **agent-native CMS & CRM framework**—and provides the repeatable playbook for porting an existing Airtable-backed website identically into Blood.

---

## North Star Architecture

Every feature should compound along five non-negotiable axes:

1. **Blood-Native & Extractable**: Core capabilities live as standalone, zero-`unsafe` packages under `pkg/` (`loom_wire`, `loom_orm`, `loom_schema`, `loom_auth`, `loom_cms`, `loom_agent`, `loom_ui`) with explicit `caps` and native `blood test` suites on `sql.sqlite.Memory`.
2. **Zero-Runtime-JS Dynamic SSR + Instant Freshness**: Public websites ship **0 B JS and 0 B WASM** via `apps/web` (`web.View.render_html(..., .Static)`), rendered dynamically on the fly from D1 in `worker.wasm`. We intentionally avoid build-time static pre-rendering so edits from Studio or AI agents are live the instant they commit—layering optional Cloudflare Edge Cache API (`caches.default`) with version-keyed or write-triggered invalidation only where high-traffic read amplification calls for it.
3. **GoodAuth (`pkg/loom_auth` v2)**: Production-grade, extractable Blood auth backed exclusively by Cloudflare WebCrypto + Email Service—covering humans (Email OTP, Passkeys, OAuth/SSO, Turnstile) and agents (scoped tokens, RBAC policies, immutable audit logs).
4. **Agent-Native First-Class Citizen (`pkg/loom_agent`)**: Every `@derive(sql.Table)` collection and global automatically projects into typed **MCP tools**, structured resources, draft/proposal safety rails, and machine-readable site indexes (`/llms.txt`, `/.well-known/loom-agent.json`).
5. **Fully Cloudflare-Native**: One Alchemy v2 stack (`alchemy.run.ts`) composing D1, R2, Images, Email Service, Cache API/KV, Queues, Workflows, Workers AI, Vectorize, Durable Objects, and Turnstile behind a single Blood Worker.

---

## Phased Game Plan (Composable Lego Blocks)

### Phase 1 — Dynamic Tier 0 Speed & Zero-Staleness Edge Caching

Keep every public route **live and immediately consistent** with D1 while minimizing edge latency—no build-time pre-render pipeline or rebuild waits:

- **Fast dynamic Tier 0 SSR by default**:
  - `apps/web` renders HTML directly from D1 inside `worker.wasm` (`0 B` JS, single-pass HTML emission).
  - Add composite SQLite indexes on `(status, published_date DESC)` / `(status, slug)` and batch D1 reads (`DB.batch([...])` over the JSPI bridge) so a full page (site settings + navigation + entries) resolves in a single D1 round trip.
- **Zero-staleness HTTP & optional Edge Cache**:
  - Emit strong/weak `ETag` headers derived from a lightweight D1 content generation counter (`site_meta.content_version`, incremented atomically on any publish/global mutation) so repeat hits return instant `304 Not Modified`.
  - Optionally wrap anonymous `GET` public routes in Cloudflare's Edge Cache API (`caches.default`) keyed by `(path, content_version)` or `stale-while-revalidate` + immediate purge on publish—so adding or editing content via Studio or an agent reflects live immediately with zero rebuild step.
- **Automatic feeds & SEO endpoints**:
  - Dynamically render `/sitemap.xml`, `/rss.xml`, and `/llms.txt` straight from published D1 tables so newly added entries appear right away.
- **Draft preview bypass**:
  - Authenticated Studio sessions (`loom_session` cookie) or Bearer `read:drafts` tokens always bypass edge caching and render live drafts directly.

### Phase 2 — Typed Relations, FTS5 Search & CRM Primitives

Elevate `pkg/loom_orm` and `pkg/loom_schema` from flat collections into a true relational CMS + CRM core:

- **Foreign Keys & Relations**:
  - Extend `FieldSpec` with `Relation { target_collection, many: bool }` and join-table helpers (`post_tags`, `contact_companies`, `deal_contacts`).
  - Batch relation loading (`hydrate_relations`) so Studio pickers and Tier 0 SSR avoid N+1 D1 queries.
- **SQLite FTS5 Full-Text Search**:
  - Emit FTS5 virtual tables + triggers in `loom_orm.SchemaBuilder` (`migrations/`) for instant search across Studio, public websites, and agent queries.
- **Views, Filters & CRM Starter Pack (opt-in schema module)**:
  - Saved filtered/sorted views (`status`, `stage`, `owner_id`, date ranges) stored in D1.
  - Optional CRM `@derive(sql.Table)` models (`Contact`, `Company`, `Deal`, `Activity`, `FormSubmission`) using the exact same ActiveRecord + Revision + Studio form machinery as CMS content—so a single Studio manages both your website and your customer pipeline.

### Phase 3 — GoodAuth (`pkg/loom_auth` v2)

Turn `pkg/loom_auth` into an extractable, drop-in Blood auth library suitable for any Cloudflare Blood app:

- **Human Auth**:
  - Email OTP via Cloudflare Email Service *(shipped)*.
  - **Passkeys / WebAuthn**: Challenge generation + COSE/ECDSA signature verification bridged to Cloudflare WebCrypto (`crypto.subtle`).
  - **OAuth / OIDC SSO** (Google, GitHub) via signed state cookies + Worker `fetch` bridge (`cf_http_fetch`).
  - **Cloudflare Turnstile**: Optional server-side token verification on public lead forms and OTP request endpoints.
- **RBAC & Scoped Agent Identity**:
  - Roles (`admin`, `editor`, `reviewer`, `agent`, `viewer`) and per-collection permission predicates (`read`, `draft`, `publish`, `delete`, `crm:write`).
  - **Agent Tokens**: Scoped Bearer tokens (`loom_agt_...`, SHA-256 hashed in D1, never stored raw) tied to an `actor_id`, allowed collections/tools, expiration, and per-minute rate limit.
- **Audit Trail**:
  - Immutable `auth_audit_log` table recording sign-ins, role changes, API key creation, and every agent mutation (`actor_type = "human" | "agent"`, `actor_id`, `action`, `target_table`, `target_id`).

### Phase 4 — Agent-Native Tooling & MCP Protocol (`pkg/loom_agent`)

Make Loom natively operable by Claude, Codex, Antigravity, and autonomous background agents without brittle scraping or ad-hoc scripts:

- **Built-in MCP Server (`POST /api/mcp`)**:
  - Pure-Blood JSON-RPC 2.0 handler in `pkg/loom_agent` speaking the Model Context Protocol (Streamable HTTP) right inside the single Worker, authenticated with GoodAuth scoped Agent Tokens.
- **Schema-Driven Tool Projection**:
  - Every collection and global in `SchemaManifest` automatically generates structured MCP tools and JSON Schemas:
    - `loom_schema_inspect` — returns collections, fields, relations, enums, and CRM pipeline stages.
    - `loom_query` / `loom_search` — filtered ActiveRecord + FTS5 + semantic search queries.
    - `loom_get` — fetch single entry + revision history + linked relations.
    - `loom_draft_upsert` — create or update a **draft** (validated against schema rules, stamped `actor_type = "agent"`).
    - `loom_propose_patch` — propose field-level diffs on a published entry as a pending review item without overwriting live content.
    - `loom_publish` / `loom_rollback` — gated by explicit `content:publish` scope (optional human approval queue in Studio).
    - `loom_media_list` / `loom_media_upload_from_url` — ingest images into R2 with dimension sniffing + alt-text.
    - `loom_crm_log_activity` / `loom_crm_upsert_contact` — log notes, inbound emails, calls, and pipeline transitions.
- **Human-in-the-Loop Editorial Safety**:
  - Every agent edit creates a revision (`revisions` table) and optional **Proposal** state in Studio with side-by-side diff + Approve/Reject buttons.
  - Studio shows an "Agent Activity" feed so humans see every tool call and can roll back any change in one click.
- **Machine-Readable Public Discovery**:
  - Auto-served `/llms.txt` and `/llms-full.txt` rendered from published ActiveRecord tables (Tier 0, `0 B` JS).
  - `/.well-known/loom-agent.json` advertising capabilities, MCP endpoint, public read APIs, and schema manifest.

### Phase 5 — Full Cloudflare-Native Compounding Primitives

Extend the `host/worker.mjs` ↔ `apps/worker/host.blood` JSPI bridge (using the 3-step binding recipe in `docs/architecture.md`) to lean into everything Cloudflare builds:

| Cloudflare Primitive | Status | Loom Role |
| --- | --- | --- |
| **Workers + JSPI WASM** | Live | Single-origin Blood runtime (`worker.wasm`) + bounded 4-instance pool |
| **Edge Static Assets** | Live | `/assets/*` (`studio.wasm`, CSS, `blood-dom.min.js`) |
| **D1 (SQLite)** | Live | Per-type `@derive(sql.Table)` collections, globals, auth, revisions, FTS5 |
| **R2** | Live | Raw media blobs and scheduled SQL/JSON backups |
| **Cloudflare Images** | Live | Zero-storage AVIF/WebP resize/fit edge transforms via `/media/:id` |
| **Email Service (Send)** | Live | `loom_auth` OTPs + future CRM transactional notifications |
| **Email Routing (Inbound)** | Planned | Turn inbound emails (`leads@`, `support@`) into CRM `Activity` / `Contact` rows automatically |
| **Cache API (`caches.default`)** | Planned | Optional version-keyed edge caching for hot Tier 0 HTML routes (instant freshness on write) |
| **Queues** | Planned | Async webhooks, Vectorize re-indexing, batch Airtable/CSV imports |
| **Workflows** | Planned | Durable multi-step CRM/editorial pipelines (scheduled publish, lead enrichment, approval reminders) |
| **Workers AI + Vectorize** | Planned | Automatic embeddings on publish for hybrid FTS5 + semantic agent search & auto alt-text |
| **Durable Objects** | Planned | Real-time Studio presence/edit locks, per-token rate limiters, stateful agent WebSocket sessions |
| **Turnstile** | Planned | Invisible bot protection on public CRM forms and OTP endpoints |

---

## Phase 6 — Playbook: Porting an Existing Airtable-Backed Website Identically to Blood

Use this exact sequence in a fresh agent session when porting an existing Airtable-backed site into Loom so the new Blood site is **pixel-, URL-, SEO-, and content-identical** with **0 B client JS** (wherever the original didn't strictly need client state):

### Step 1 — Capture Ground Truth from the Existing Site & Airtable
1. **Airtable Schema Export**: Inspect every Airtable base, table, field type (text, long text/markdown, single/multi select, checkbox, date, URL, number, linked record, lookup/rollup, attachment), and view filter (e.g. `Status = "Published"`, sort orders).
2. **Route & SEO Inventory**: Crawl or list every route of the existing website (`/`, collection indexes, detail pages, static pages, redirects, `/sitemap.xml`, RSS feeds, OpenGraph/Twitter meta tags, canonical URLs, JSON-LD).
3. **Visual Baseline**: Capture desktop (`1280×800`) and mobile (`390×844`) screenshots of every distinct page template via `agent-browser` into a scratch directory so parity can be verified visually at the end.

### Step 2 — Model Every Airtable Table as a Blood ActiveRecord Struct
1. Add one `@derive(sql.Table)` struct per Airtable table in `pkg/loom_schema/models.blood`:
   - Map Airtable field types directly to Blood SQLite types:
     - Single/Long text, Rich text, Email, URL, Single select → `str` / `Option<str>`
     - Checkbox → `bool`
     - Number / Currency / Rating → `i64` or `f64`
     - Date / DateTime → `str` (ISO-8601 UTC)
     - Single Attachment → `Option<str>` (FK to `media.id`)
     - Multi-select / Multi-attachment → normalized child/join table or typed JSON array field
     - Linked Record (1:N) → `<target>_id: Option<str>`
     - Linked Record (M:N) → explicit `@derive(sql.Table)` join table (e.g. `project_tags`)
   - Include `@sql.Table(unique: true) pub airtable_id: Option<str>` on every imported model so imports are **100% idempotent** and can be re-run right before DNS cutover.
2. Register every collection and field in `pkg/loom_schema/active_record.blood` (`schema_sql()`, `manifest()`, ActiveRecord CRUD) and wire dispatch in `pkg/loom_cms/content.blood`.
3. Run `pnpm migrate` to emit the D1 SQL schema and add `sql.sqlite.Memory` tests in `pkg/loom_schema/schema_tests.blood`.

### Step 3 — Build an Idempotent `loom-cli import-airtable` Importer
> Critical: Airtable attachment URLs expire after ~2 hours. Never store Airtable CDN URLs in D1—always download every attachment permanently into R2!

1. Add an `import-airtable` subcommand to `apps/cli` (or a small migration script feeding Loom's admin API / D1 + R2):
   - Reads Airtable JSON dump or Airtable REST API (`AIRTABLE_TOKEN`, `AIRTABLE_BASE_ID`).
   - **Pass 1 (Media)**: Downloads every attachment once (deduped by Airtable attachment ID/hash), uploads to Cloudflare R2 (`MEDIA`), sniffs exact PNG/JPEG/GIF/WebP dimensions, and inserts into `media` table.
   - **Pass 2 (Parent tables)**: Upserts lookup/parent tables first (e.g. `authors`, `categories`, `tags`) keyed by `airtable_id`.
   - **Pass 3 (Child tables & join rows)**: Resolves Airtable linked record IDs → Loom primary keys and upserts all content rows + join rows.
   - **Pass 4 (Verification)**: Prints row counts per table and asserts zero dangling foreign keys or broken media references.

### Step 4 — Rebuild Public Templates in Tier 0 Blood (`apps/web`)
1. Port every layout, partial, navigation bar, footer, and detail template into `apps/web/web.blood` using `web.View` + `pkg/md` (GFM) and `assets/web.css`.
2. Preserve exact URL paths, status codes, trailing-slash behavior, `<meta>` / OpenGraph / JSON-LD tags, and add `301` redirect rules in `apps/worker/router.blood` for any legacy URLs.
3. Keep public pages **Tier 0 (`0 B` JS, `0 B` WASM)** by default. Only add a tiny progressive-enhancement `<script>` or isolated Tier 2 `blood-web` island if a specific widget genuinely requires client-side interactivity.
4. Serve every migrated image through `/media/:id?w=...&f=auto` so Cloudflare Images automatically delivers optimal AVIF/WebP sizes with explicit `width` and `height` attributes.

### Step 5 — Verify 1:1 Parity, Edge Latency & Cut Over
1. Confirm batched D1 queries + optional version-keyed `ETag` / Edge Cache API behave cleanly so any Studio edit or new entry shows up immediately on the live public site.
2. Run the full verification gate:
   ```bash
   blood check && blood lint && blood test && pnpm build
   ```
3. Run a live visual & functional parity audit with `agent-browser` against `pnpm dev` and staging:
   - Compare side-by-side desktop + mobile screenshots against Step 1 baseline.
   - Assert every internal link returns `200`, every `<img>` loads with `naturalWidth > 0`, and `document.querySelectorAll("script").length === 0` on Tier 0 pages.
   - Verify Studio editing of every imported collection (edit a record → publish → confirm live public page updates immediately).
4. Set `LOOM_DOMAIN`, `LOOM_ADMIN_EMAILS`, `LOOM_FROM_EMAIL`, and `BETTER_AUTH_SECRET`, run final idempotent Airtable delta sync, deploy via `pnpm deploy:prod`, and switch DNS!
