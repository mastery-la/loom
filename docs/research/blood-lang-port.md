# Loom → Blood-Lang Full-Stack Port: Primary-Source Research & Architecture Lay of the Land

- **Date:** December 28, 2026
- **Scope:** Primary-source technical survey for porting Loom CMS (API, Studio, Public Website, Auth, Wire Protocol, and ActiveRecord-style D1 ORM) to **Blood** (`anomalyco/blood`), deployed as a **single Cloudflare Worker** managed by **Alchemy v2**.
- **Current Machine Status:** `wasm-ld` and `lld` are already installed (`/opt/homebrew/bin/wasm-ld`, `/opt/homebrew/bin/lld`), along with `wrangler`. The `blood` CLI is not yet installed.

---

## 1. Executive Summary

Porting Loom to idiomatic **Blood** (`anomalyco/blood`, created by Kit Langton / Anomaly) is **technically viable today** and maps surprisingly well onto Loom's exact architecture — with three major architectural wins and four clear pre-alpha constraints to engineer around:

### Key Wins
1. **Single Cloudflare Worker on Alchemy v2 works natively.** Alchemy v2's `Worker` resource already includes a first-class prebuilt bundle provider (`bundle: false`, `Prebuilt.js`) that uploads `**/*.wasm` as `CompiledWasm` (`WebAssembly.Module`), `**/*.js`/`**/*.mjs` as ES modules, and static assets (`assets: { directory, runWorkerFirst }`) alongside `D1`, `R2`, `Images`, and `Email.SendEmail` bindings — with live `alchemy dev` directory watching and zero rolldown re-bundling. Consolidating `apps/api`, `apps/studio`, and `apps/web` into **one Worker** eliminates Service Bindings, same-origin Studio `/api/$` proxying, and cross-origin cookie headaches on `*.workers.dev`.
2. **`anomalyco/blood-web` matches Loom's two-layer design verbatim.** `blood-web` ships a 3-tier progressive ladder:
   - **Tier 0 (`0 B JS`, `0 B WASM`)** for Loom's public NYT × Tumblr website (`/`, `/journal`, `/journal/:slug`, `/:slug`), rendered directly on the edge from D1 + Blood's pure `pkg/md` GFM renderer.
   - **Tier 2 (`blood-dom.min.js` at 10.5 KB Brotli + one shared `studio.wasm`)** for Loom's Apple-inspired Studio (`/studio/*`), driven by Blood's TEA state machine (`IslandHost<State, Msg>`) and `BWOP` v1 binary DOM-patch stream.
3. **Blood already ships `@derive(sql.Table)` in `pkg/sql`.** Rather than building an ActiveRecord layer from scratch, Blood's first-party `pkg/sql` already provides `@derive(sql.Table)`, `@derive(sql.Row)`, `@derive(sql.Patch)`, typed `Col<T>` handles, `create_table_sql(.Sqlite)`, parameterized `sql"..."` interpolation, `sql.migrate`, and `sql.sqlite.Memory` (backed by pure-Blood `bsqlite`) for zero-mock native `blood test` runs.

### Critical Constraints & Pre-Alpha Realities
1. **Crypto is explicitly unaudited.** `anomalyco/blood/pkg/README.md` warns: *"Blood's cryptography and TLS are early pre-alpha and unaudited: `std.crypto`, BLAKE3 in `std.hash`, ... `jwt`. Don't use them in production."* For Loom Auth & API keys, we must define a pure Blood `service Crypto` capability whose production Cloudflare Worker layer delegates CSPRNG, SHA-256, and HMAC-SHA256 to Cloudflare Workers' native **WebCrypto** (`crypto.getRandomValues`, `crypto.subtle`).
2. **Async Cloudflare bindings vs. synchronous `wasm32` Blood.** Blood's `wasm32-unknown-unknown` target is single-threaded (`Tasks.width() == 1`) with no stackless continuations (`blood-web/docs/research.md`). Bridging async `env.DB` (D1), `env.MEDIA` (R2), `env.IMAGES`, and `env.EMAIL` into the Worker WASM module requires choosing between:
   - **Option A (Spike #0 candidate — WebAssembly JSPI):** `workerd` supports `WebAssembly.Suspending` / `WebAssembly.promising`, and Blood supports `wasm32` `extern service` imports. If JSPI works cleanly with Blood's LLVM `wasm32` output in `workerd`, then `layer D1Db: sql.Db` runs **straight-line idiomatic `needs { sql.Db }` code** identically in native tests and on Cloudflare.
   - **Option B (Proven fallback — Step-based `WorkerAction`):** Extend `blood-web`'s existing zero-import `bw_http_start` / `bw_http_resume` coroutine loop (`js/blood-worker.js`) with `D1`, `R2`, `IMAGES`, `EMAIL`, and `CRYPTO` actions. Zero WASM imports, proven in production on `blood-lang.org`, at the cost of explicit per-route step machines.
3. **No UI component kit like `@ui-sdk/react`.** `blood-web` has no prebuilt modal, popover, select, or command-palette library. We will build a lean, extractable `pkg/loom_ui` on `web.View<Msg>` using native HTML `<dialog>`, ARIA semantics, Tailwind/CSS custom properties, and tiny `CMD_PORT` browser hooks where the DOM requires imperative calls (`dialog.showModal()`, multipart `FormData` file upload).
4. **Rapid pre-alpha churn.** Blood cut five releases in five days (`v0.0.21` on Dec 23 → `v0.0.25` on Dec 27, 2026) and explicitly enforces zero backwards compatibility during `0.x`. Pin `toolchain: "0.0.25"` in `workspace.blood` and pin `blood-web` by full commit SHA in `package.blood` + `package.lock`.

---

## 2. Ecosystem Lay of the Land (Primary Sources)

### 2.1 Core Language & Toolchain (`anomalyco/blood`)
- **Repository:** [`anomalyco/blood`](https://github.com/anomalyco/blood) (`dev` default branch, ~19k stars, latest release **`v0.0.25`** published Dec 27, 2026).
- **Compiler & Targets (`docs/targets.md`):** Self-hosting LLVM compiler targeting native macOS/Linux/Windows/mobile plus **`wasm32-unknown-unknown`** (`--emit cdylib`, auto-passes `--export-memory` to `wasm-ld`) and `wasm32-wasip1`.
- **Typed Effects & Capability Sandboxing (`docs/guide/effects.md`, `docs/guide/packages.md`):**
  - Functions declare explicit effect rows: `fn f(x: T) -> U needs { S } fails { E }`.
  - Services are open interfaces (`pub service Db { ... }`); callers wire implementations at roots (`main`, `test`, or needs-free `@export` entrypoints) via `provide { LayerA, LayerB } { ... }`.
  - Wrapping layers stack cleanly (`layer S.Wrap: S needs { S }`), matching Effect-TS's `Layer` composition model closely.
  - Package manifests (`package.blood`) bound host authority with `caps: [...]` (e.g., `caps: []` for pure client/WASM/shared packages). Transitive capability usage requires explicit root `Grant { via: [...], caps: [...] }` in `workspace.blood`.
- **Compile-Time `@derive` & `std.meta` (`std/meta/derive.blood`, `pkg/sql/table.blood`):**
  - Blood supports compile-time AST derivers via `std.meta.Schema` and `quote { ... }`.
  - Derivers inspect struct/enum/service declarations and attributes (not arbitrary function bodies) and emit Blood AST (no sidecar JS/CSS files).
  - Current `std.meta` caveat noted in `pkg/sql/table.blood`: `std.meta.Item.Fn` has no `type_params` yet, so generic helpers live as top-level functions (e.g., `sql.patch_one<T, P>`) rather than generic methods on derived structs.
- **First-Party Packages Relevant to Loom (`pkg/README.md`):**
  - **`sql` + `sql.sqlite` (`bsqlite`)**: Pure `sql.Db` service (`caps: [.Clock]`), `@derive(sql.Table)`, `@derive(sql.Row)`, `@derive(sql.Patch)`, `sql"..."` bound-parameter queries, `sql.Update`, `sql.batch()`, `sql.migrate`, plus `sql.sqlite.Memory` for fast in-memory SQLite tests.
  - **`md`**: Pure Blood (`caps: []`) CommonMark 0.31.2 + GFM Markdown-to-HTML renderer (`md.to_html_with(src, md.Options.gfm())`), with safe raw-HTML escaping and URL scheme filtering built in.
  - **`cbor` / `msgpack` / `std.Json` / `bind.Pack`**: Pure-Blood binary and JSON codecs (`pkg/cbor` has RFC 8949 deterministic encoding and a flat-arena tape `Doc`; `@derive(std.Json)` and `@derive(bind.Pack)` are built into `std`).
  - **`html`**: HTML entity/escaping utilities.
  - **`http`**: Full H1/H2 server/client + `@derive(http.Api)` / `@derive(http.Query)` (great for native CLI/test harnesses; edge Workers use `blood-web`'s `WorkerReq` / `WorkerAction`).
  - **`crypto`** (*early/unaudited*): Defines a swappable `crypto.Crypto` service — useful as a design pattern, though production Cloudflare Workers should back crypto with native WebCrypto.
- **Official Agent Skills & Docs:** `anomalyco/blood` ships `AGENTS.md`, `docs/guide/*.md`, and built-in `blood guide <topic>` offline cards (including `effects`, `ownership`, `packages`, `ffi`, `language`, `testing`, `traps`).

### 2.2 Web Framework (`anomalyco/blood-web`)
- **Repository:** [`anomalyco/blood-web`](https://github.com/anomalyco/blood-web) (`dev` default branch, actively developed as of Dec 28, 2026 commit `0cad9e7`).
- **Architecture (`README.md`, `AGENTS.md`, `pkg/web/*.blood`):**
  - Pure Blood core (`pkg/web`, `caps: []`, zero `unsafe`, zero FFI) compiling to both native and freestanding `wasm32-unknown-unknown`.
  - Ships ~3,300 lines of dependency-free JS in `js/`:
    - `blood-dom.min.js` (**10.5 KB Brotli**, 11.7 KB Gzip): executes `BWOP` v1 binary DOM patches, Tier 1 declarative client ops, Tier 2 lazy WASM islands, `CMD_FETCH_EX` / `CMD_PUSH_STATE` / `CMD_SUBSCRIBE` / `CMD_PORT`, and SSE Live updates. Also decodes Blood WASM traps via `__blood_last_trap_ptr`.
    - `blood-worker.min.js` (**2.6 KB Brotli**, Worker-side only): runs a zero-import `wasm32` Worker via `bw_http_start` / `bw_http_resume` / `bw_http_flush` / `bw_http_close`.
  - **Measured WASM Sizes (`README.md`, Blood 0.0.23, `--opt z`, no `wasm-opt`):**
    - `counter.wasm`: **40.0 KB Brotli** (125 KB raw)
    - `todo.wasm` (keyed list, forms, child component): **45.5 KB Brotli** (144 KB raw)
    - `crud.wasm` (client-side router, auth gate, forms, inline edit, 1k-row keyed list): **74.4 KB Brotli** (210 KB raw)
    - ~25 KB Brotli fixed floor (allocator + view builder + LIS reconciler), paid once per shared WASM module.
  - **Four-Noun Programming Model:**
    1. `web.View<Msg>` — pure (`needs {}`) trailing-closure HTML/SVG builder with `View.memo`, `View.scope`, `SafeHtml`, `SafeUrl`. No JSX/RSX.
    2. `State` + `Msg` + `on` — TEA data-only state and reducer (second-class closures mean `Msg` is always serializable data).
    3. `web.Cmds<Msg>` — typed host commands (`fetch`, `fetch_abort`, `push_state`, `replace_state`, `set_title`, `subscribe` for `popstate`/`keydown`, `focus_sel`, `clipboard_write`, `timeout`, `port` for opaque browser hooks).
    4. `web.IslandHost<State, Msg>` — boxed in `std.hot` behind an opaque `u64` handle across `@export("bw_*")` calls, with retry-safe `flush` when JS grows its scratch buffer.
  - **Examples Verified:**
    - `examples/blood-lang/worker/worker.blood`: Pure-Blood Cloudflare Worker (`caps: []`, `ffi: Ffi { symbols: ["bw_http_*"] }`) powering `blood-lang.org`'s edge handler (routing, redirects, security headers, upstream fetch with edge cache, static asset serving).
    - `examples/crud/`: Full client-routed CRUD SPA (`model.blood`, `reduce.blood`, `draw.blood`, `crud.blood`) with auth gate, validated forms shared between client and server, inline editing, search/filter/sort over 1,000 rows, and `GET /api/items` fetch.
  - **Explicit Gaps (`README.md`, `AGENTS.md`):** No built-in `web.serve`, no dev server, no HMR, no route derive (`Router` is hand-registered), and hydration runs `init` + `draw` to adopt server nodes (not zero-hydration resumability).

### 2.3 Real-World Blood Monorepos & Cloudflare Deployments on GitHub
Inspected live `workspace.blood` manifests across the Blood ecosystem:

| Repository | Pattern | Notable Takeaways for Loom |
| --- | --- | --- |
| [`anomalyco/blood`](https://github.com/anomalyco/blood) | Large monorepo (`pkg/**`, `apps/*`, `std`, `compiler`) | Canonical `pkg/` vs `apps/` split; zero shell/Python glue where Blood CLI tools can own build/verify. |
| [`anomalyco/blood-web`](https://github.com/anomalyco/blood-web) | `pkg/web`, `pkg/web_build`, `examples/*`, `js/` | Clean separation of pure `caps: []` web packages from tiny JS host shims (`js/blood-dom.js`, `js/blood-worker.js`). |
| [`anomalyco/blood-watch`](https://github.com/anomalyco/blood-watch) | `core/`, `og/`, `web/`, `cli/` + `wrangler.jsonc` | **Live Cloudflare Workers Static Assets deployment built in Blood.** Uses a native Blood `cli/` binary (`build`, `verify`, `serve`) to compile `wasm32` (`--release --opt z`), emit content-hashed `dist/assets/*`, generate `_headers`, and verify zero-import WASM framing & CSP before deploying. |
| [`anomalyco/bloodshot`](https://github.com/anomalyco/bloodshot) | `toolchain: "0.0.23"`, `pkg/*`, `src`, `tools` | Shows fine-grained extractable packages under `pkg/` (`pkg/abi`, `pkg/tokens`, `pkg/motion`, etc.) with explicit `toolchain` pinning. |
| [`context-dot-dev/blood-browser`](https://github.com/context-dot-dev/blood-browser) | `members: ["pkg/*", ...]` + root `grants` | Demonstrates root-level `grants: [Grant { via: [...], caps: [...] }]` for transitive capabilities across a multi-package workspace. |
| [`danielwh2/dormer`](https://github.com/danielwh2/dormer) | `["contract", "web", "media", "scene", "registry", "runtime", "cli", "cabi"]` | Separates a pure `contract` wire/domain package shared by `web` (WASM) and `runtime`. |

**Package Extraction Model (`docs/guide/packages.md`):**
Blood has no central registry; Git repositories *are* the registry. Any package inside our monorepo can be consumed externally with zero migration work via:
```sh
blood pkg add github:mastery-la/loom@v0.1.0 --path pkg/loom_auth
```
Rules to keep packages cleanly extractable from day one:
- Never put a `pub fn main()` (or `std.sys.Host` provider) inside library packages under `pkg/` — keep binaries/examples in `apps/`.
- Explicitly declare `caps: []` on every pure package in `pkg/` (omitting `caps` defaults to allowing all capabilities).
- Depend on open `service` traits (`needs { sql.Db, loom_auth.EmailSender, loom_auth.Crypto }`) instead of concrete Cloudflare host glue.

---

## 3. Target Architecture: Single Cloudflare Worker + Alchemy v2

### 3.1 One Worker to Rule Everything
Instead of three separate TanStack/Effect Workers (`LoomApi`, `LoomStudio`, `LoomWeb`), Loom compiles into **one Alchemy v2 `Worker` (`Loom`)** with static assets and all four native Cloudflare bindings attached directly:

```mermaid
flowchart LR
    Browser["Browser / External Client"] --> Edge["Single Cloudflare Worker (Alchemy v2)"]
    subgraph Edge["Single Worker: Loom (bundle: false + Assets)"]
        Assets["Cloudflare Static Assets<br/>/assets/studio.*.wasm<br/>/assets/blood-dom.*.js<br/>/assets/studio.*.css<br/>/assets/web.*.css"]
        Shim["host/worker.mjs (~200 LOC)<br/>CompiledWasm + Binding Bridge"]
        Wasm["worker.wasm (Pure Blood)<br/>Router + Web SSR + Studio Shell<br/>+ CMS + Auth + ORM + Media"]
        Shim <--> Wasm
    end
    Shim --> D1["Cloudflare D1 (SQLite)"]
    Shim --> R2["Cloudflare R2 (Media)"]
    Shim --> Images["Cloudflare Images Binding"]
    Shim --> Email["Cloudflare Email Service"]
    Shim --> WebCrypto["Workers WebCrypto (CSPRNG/HMAC/SHA-256)"]
```

#### Unified URL Space (Zero Proxy, Same-Origin Cookies)
| Route Pattern | Handler | Client Payload |
| --- | --- | --- |
| `/assets/*`, `/favicon.svg` | Cloudflare Static Assets (assets-first, `immutable` cache) | Static CSS, `blood-dom.min.js`, `studio.<hash>.wasm` |
| `/`, `/journal`, `/journal/:slug`, `/:slug` | Blood Worker SSR (`apps/web` + `pkg/md`) | **Tier 0: 0 B JS, 0 B WASM** (pure HTML + minimal serif CSS) |
| `/studio`, `/studio/*` | Blood Worker HTML shell + Studio WASM mount | **Tier 2: `blood-dom.min.js` (10.5 KB br) + `studio.wasm`** |
| `/api/rpc/*` | Blood Worker binary RPC (`pkg/loom_wire`, session cookie + CSRF) | `bind.Pack` / CBOR binary frames |
| `/api/auth/*` | Blood Worker Auth (`pkg/loom_auth`: send OTP, verify OTP, session, logout) | Binary/JSON + `HttpOnly; Secure; SameSite=Lax` cookie |
| `/api/content/:collection`, `/api/content/:collection/:slug`, `/api/globals/:slug` | Blood Worker Public Delivery API (CORS `*`, Bearer `read:drafts` preview) | JSON (`@derive(std.Json)`) |
| `/media/:id` (`?w=&h=&fit=&f=&q=`) | Blood Worker Media Delivery (R2 + Cloudflare `IMAGES` transform) | Raw / transformed image bytes (`immutable` cache) |
| `/api/health` | Blood Worker health check | JSON |

#### Alchemy v2 Configuration (`alchemy.run.ts`)
Verified from `node_modules/@alchemy.run/cloudflare/lib/Workers/Sources/Prebuilt.d.ts`, `Prebuilt.js`, and `Assets.d.ts`:
- Setting `bundle: false` on `Worker("Loom", ...)` activates `makePrebuiltSource`, whose `defaultModuleRules` upload:
  - `**/*.js`, `**/*.mjs` as ES modules
  - `**/*.wasm` as **`CompiledWasm`** (importable directly in `worker.mjs` as `import workerWasm from "./worker.wasm"`)
  - `**/*.sql`, `**/*.html`, `**/*.txt`, `**/*.bin` as text/data
- Setting `assets: { directory: path.resolve(import.meta.dirname, "dist/public"), runWorkerFirst: false }` (with hashed files under `dist/public/assets/`) serves `/assets/*` straight from Cloudflare's edge asset layer without even invoking the Worker, while every non-asset route (`/`, `/studio/*`, `/api/*`, `/media/*`) falls through to `worker.mjs` → `worker.wasm`!
- Under `alchemy dev`, `watchPrebuiltWorkerBundle` fs-watches `dist/worker/` and reloads the Worker byte-for-byte whenever `loom-cli build` updates `worker.wasm` — **no rolldown, no Vite, no TanStack, no Wrangler config needed**.
- `D1.Database("LoomDb", { migrations: path.resolve(import.meta.dirname, "migrations") })` continues to manage D1 schema migrations in Alchemy v2 (using standard `.sql` files generated by our Blood CLI from `@derive(sql.Table)` models!).

### 3.2 Bridging Async Cloudflare Bindings to Blood WASM (The Crucial Design Decision)

Because Blood's `wasm32-unknown-unknown` target has **no threads and no stackless continuations**, calling async Cloudflare Worker bindings (`await env.DB.prepare(...).all()`, `await env.MEDIA.put(...)`, `await env.IMAGES.input(...).transform(...)`, `await env.EMAIL.send(...)`) from WASM has two concrete architectures:

| Criterion | Option A: WebAssembly JSPI (`extern service` + `WebAssembly.Suspending`) | Option B: Step-Based Host Actions (Extended `blood-worker.js`) |
| --- | --- | --- |
| **WASM imports** | Small host module (`cf_host`: `d1_run`, `r2_get`, `r2_put`, `r2_del`, `images_tx`, `email_send`, `crypto_op`) | **Zero imports** (`imports.length === 0`) |
| **Blood handler ergonomics** | **10/10 — Plain straight-line Blood!** `Post.find(id)?`, `Auth.verify_otp(...)?`, `sql.tx` work identically in `blood test` (`sql.sqlite.Memory`) and Cloudflare Workers (`D1Db`). | **5/10 — Explicit state machines** per multi-step route (`Start` → `AfterAuth` → `AfterQuery` → `Done`) because Blood cannot suspend across a `needs { sql.Db }` call. |
| **Native `blood test` parity** | Exact same handler functions tested natively with `provide { sql.sqlite.Memory, FakeR2, FakeEmail }`. | Domain/SQL building tested natively, but HTTP step machines must be stepped by a custom test driver. |
| **Runtime certainty in `workerd`** | **Needs 20-min Spike #0 verification.** `workerd` uses JSPI internally for Emscripten Rust & `node:wasi`, but we must verify user-script `WebAssembly.Suspending` works with Blood's LLVM `wasm32` ABI and `std.hot` both in `alchemy dev` and deployed `*.workers.dev`. | **100% proven today** in `anomalyco/blood-web/examples/blood-lang/worker`. |
| **Binary streaming / R2 uploads** | Passes raw linear-memory slices directly (no base64). | Needs binary frame upgrade over `blood-worker.js`'s text/base64 framing (easy with `bind.Pack` or raw length-prefixed frames). |

**Spike #0 Empirical Verdict (Verified Dec 28, 2026 on `blood 0.0.25` + Alchemy v2 `workerd`):**
- **Option A (WebAssembly JSPI + Per-Request `CompiledWasm` Instantiation) PASSED 100%!**
- `workerd` exposes both `WebAssembly.Suspending` and `WebAssembly.promising` to user Worker scripts out of the box (`compatibility.date: "2026-11-17"`).
- A full Blood `layer D1Db: sql.Db` over binary-framed JSPI (`cf_d1_call` / `cf_d1_take`) executed real `@derive(sql.Table)` DDL (`SpikeNote.create_table_sql(.Sqlite)`), `SpikeNote.insert`, `SpikeNote.find`, and `sql"SELECT ..."` against live Cloudflare D1 with **zero manual state machines**.
- **Concurrency & Boot Overhead:** Instantiating the precompiled `CompiledWasm` module per HTTP request (`WebAssembly.instantiate(workerWasm, ...)`) measured **0–1 ms** (`10/10` concurrent JSPI requests returned `200 OK` cleanly with complete linear-memory & JSPI-stack isolation and zero shared mutable state).
- **WASM Sizes (`--release --opt z`, no `wasm-opt`):** `worker.wasm` (`pkg/sql` + `@derive(sql.Table)` + `pkg/md` + `pkg/web` + `D1Db`) = **381 KB raw**; `counter.wasm` Tier 2 island = **122 KB raw**.
- **Live Browser E2E (`agent-browser`):** Single Worker served SSR HTML from D1 + `pkg/md`, Cloudflare Static Assets served `/assets/blood-dom.min.js` (`text/javascript`) and `/assets/counter.wasm` (`application/wasm`), and the hydrated `blood-web` island handled clicks (`7 → 9 → 8`) with **zero console or WASM errors**.
- **Locked Architecture:** Proceed with **Option A (Per-Request JSPI)** for all Cloudflare bindings (`D1`, `R2`, `Images`, `Email`, `WebCrypto`) — keeping all business logic in straight-line `needs { ... }` Blood testable natively with `sql.sqlite.Memory`. Reference implementation lives in `spike/` on branch `blood-port`.

---

## 4. Minimal ActiveRecord-Style Per-Type D1 Framework (`pkg/loom_orm`)

### 4.1 What Blood's `pkg/sql` Already Gives Us
Verified from `anomalyco/blood/pkg/sql/README.md`, `table.blood`, and `derive_table_tests.blood`:

```blood
@derive(sql.Table, std.Json, Eq, Show)
@sql.Table(name: "posts")
pub struct Post {
    @sql.Table(pk: true) pub id: str,
    @sql.Table(unique: true) pub slug: str,
    pub title: str,
    @sql.Table(default_expr: "'draft'") pub status: str,
    pub excerpt: str,
    @sql.Table(default_expr: "'craft'") pub category: str,
    pub author_id: Option<str>,
    pub cover_image_id: Option<str>,
    pub published_date: Option<str>,
    @sql.Table(default_expr: "4") pub reading_time: i64,
    @sql.Table(default_expr: "0") pub featured: bool,
    @sql.Table(default_expr: "'[]'") pub tags_json: str,
    pub body: str,
    pub published_at: Option<str>,
    pub created_by: Option<str>,
    pub updated_by: Option<str>,
    pub created_at: str,
    pub updated_at: str,
}
```

From that single declaration, `pkg/sql` **automatically generates**:
- `Post.create_table_sql(.Sqlite)` — SQLite DDL
- `Post.column_defs()` — typed column metadata
- `Post.c()` — typed column handles (`Post.c().slug`, `Post.c().status`, `Post.c().featured`)
- `Post.table()` / `Post.cols()` / `Post.cols_as("p")` — validated SQL fragments
- `Post.find(id)?` → `Option<Post>`
- `Post.insert(row)?`, `Post.update(row)?`, `Post.delete(id)?`
- `impl sql.Row for Post` (row decoding)
- Composable `sql"SELECT ${Post.cols()} FROM ${Post.table()} WHERE ${Post.c().slug} = $slug".query_opt<Post>()?`
- Partial updates via `@derive(sql.Patch)` (`std.FieldPatch` fields) + `sql.patch_one`!

### 4.2 What `pkg/loom_orm` Adds (Keep It Minimal!)
Instead of a heavy ORM or a generic `entries(data JSON)` blob table, `pkg/loom_orm` adds only the ~400–600 LOC needed to turn `@derive(sql.Table)` structs into a Rails-ActiveRecord-inspired CMS model layer:

1. **Per-Type Typed Tables (No Shared `entries` Blob):**
   - **Collections:** `pages`, `posts`, `authors` — each its own SQLite table in D1 with real typed columns, `UNIQUE(slug)`, foreign keys (`author_id REFERENCES authors(id)`, `cover_image_id REFERENCES media(id)`), and queryable indexes (`(status, updated_at)`, `(category, status)`, `(featured, published_date)`).
   - **Globals (Singletons):** `site_settings` and `navigation` — single-row typed tables (`id INTEGER PRIMARY KEY CHECK (id = 1)`).
   - **System Tables:**
     - `revisions(id, model_table, record_id, version, status, snapshot_json, created_by, created_at)` — keeps full version history & one-click restore across *any* typed model table!
     - `media(id, r2_key, cf_image_id, filename, mime_type, size, width, height, alt, folder, uploaded_by, created_at, updated_at)`
     - `api_keys(id, name, key_prefix, key_hash, scopes_json, last_used_at, expires_at, created_by, created_at, revoked_at)`
     - Auth tables owned by `pkg/loom_auth`: `auth_users`, `auth_sessions`, `auth_otps`.
2. **ActiveRecord Query & Lifecycle Conventions (`LoomRecord` trait / helpers):**
   - `where_all` / `order_by` / `limit` / `offset` scoped chain builders wrapping `pkg/sql`'s `sql.where_all` and `sql.opt`.
   - `before_save` validation hook (required fields, slug auto-generation from title, slug uniqueness check, min/max numeric bounds, enum/select allowlist).
   - Automatic `published_at`, `created_at`, `updated_at` timestamp stamping + revision snapshot insertion inside a single atomic D1 batch (`env.DB.batch([...])` — note: Cloudflare D1 executes `DB.batch()` atomically as a SQLite transaction, whereas interactive `BEGIN`/`COMMIT` statements are NOT supported over D1's HTTP/RPC API!).
3. **Studio Introspection Metadata (`ModelSchema`):**
   - Even though each collection is a real typed SQLite table, Loom Studio still needs to render forms, search, filters, relation pickers, and media pickers dynamically without hand-coding every editor screen.
   - Each model pairs its `@derive(sql.Table)` struct with a concise `ModelMeta` descriptor (field labels, placeholders, widgets: `Text`, `Textarea`, `Slug { from }`, `RichText`, `Select { options }`, `Relation { target_table }`, `Media`, `Date`, `Number { min, max }`, `Boolean`, `Tags`, `Json`).
   - Future enhancement: a custom `@derive(loom.Model)` using `std.meta` can emit `ModelMeta` directly from struct field attributes!
4. **D1 Migration Generation (`loom-cli migrate`):**
   - Reads `T.create_table_sql(.Sqlite)` + declared indexes/FKs for every registered model (plus `loom_auth` tables) and emits deterministic, Alchemy-compatible SQL migration files under `migrations/<timestamp>_<name>/migration.sql` (or flat `.sql` files — verify exact format accepted by Alchemy v2 `D1.Database`).
   - Important D1 nuance: D1 does **not** allow multi-request interactive transactions (`BEGIN` ... separate roundtrip ... `COMMIT`); `D1Db` maps `sql.batch()` directly to `env.DB.batch([...])` (atomic in D1!) and runs migrations via Alchemy's D1 migration runner at deploy/dev startup.

---

## 5. Wire Protocol Architecture (Idiomatic Blood End-to-End)

Loom has **three distinct wire surfaces**, each picking the optimal idiomatic Blood format:

1. **Browser DOM Wire (`studio.wasm` → `blood-dom.min.js`):**
   - **`BWOP` v1** (`anomalyco/blood-web/pkg/web/op.blood`): Compact binary opcode stream + UTF-16-indexed UTF-8 string arena + binary command payloads. Already built, tested, and optimized with LIS list diffing and template cloning.
2. **Studio ↔ Worker RPC Wire (`/api/rpc/*`):**
   - **Pure-Blood Typed Binary RPC via `@derive(bind.Pack)`** (or `pkg/cbor` deterministic encoding) defined once in **`pkg/loom_wire`** (`caps: []`) and imported by **both** `apps/studio` (browser `wasm32`) and `apps/worker` (Cloudflare Worker `wasm32`)!
   - Why `@derive(bind.Pack)` over JSON for Studio ↔ Worker:
     - Built directly into Blood `std` (`docs/guide/ffi.md`: `v.pack(mut out)`, `bind.Pack.unpack(b, mut r)?`).
     - Zero schema drift: a single `pub enum StudioReq` / `pub enum StudioRes` / `pub enum ApiError` enforces compile-time exhaustiveness across frontend and backend!
     - Smaller WASM codegen and wire payloads than JSON string escaping/parsing.
     - Works over standard `POST /api/rpc` (`application/octet-stream`) via `blood-web`'s `CMD_FETCH_EX` (note: check whether `CMD_FETCH_EX` in `blood-dom.js` currently encodes request/response bodies as UTF-8 text; if so, either pass base64/CBOR or add a 15-line binary fetch hook / `CMD_PORT` for binary RPC + multipart media uploads!).
   - Alternative if we want instant `curl`/DevTools inspectability during early debugging: `@derive(std.Json)` on the exact same `pkg/loom_wire` types, with a one-line switch to `bind.Pack` / `pkg/cbor`!
3. **External Content Delivery Wire (`/api/content/*`, `/api/globals/*`, `/media/:id`):**
   - **Standard JSON (`@derive(std.Json)`)** with public CORS headers (`Access-Control-Allow-Origin: *`) and optional `Authorization: Bearer <api_key>` for `?preview=true`, preserving 100% compatibility with external frontends and the current Delivery API contract.

---

## 6. Extractable Blood Auth Package (`pkg/loom_auth`)

Replaces Better Auth (`better-auth` + `emailOTP` plugin) with a clean, dependency-free, **extractable Blood package** (~500–700 LOC) that any Blood web app can pull in via `blood pkg add github:mastery-la/loom@vX.Y.Z --path pkg/loom_auth`.

### Capabilities & Services (Hexagonal, Pure Core `caps: []`)
```blood
pub service EmailSender {
    fn send_otp(to: str, code: str, purpose: OtpPurpose) fails { AuthError }
}

pub service Crypto {
    fn random_bytes(len: u64) -> Vec<u8> fails { AuthError }
    fn sha256(data: [u8]) -> [u8; 32]
    fn hmac_sha256(key: [u8], data: [u8]) -> [u8; 32]
    fn ct_eq(a: [u8], b: [u8]) -> bool
}
```
- **Production Worker Layer:** `WebCrypto` (Cloudflare Workers' audited native `crypto.getRandomValues` + `crypto.subtle`) + `CfEmailSender` (`env.EMAIL.send(...)` using Cloudflare Email Service; in dev mode logs OTP clearly to terminal just like current `apps/api/src/services/email.ts`).
- **Native Test Layer (`blood test`):** Deterministic `FixedCrypto` + `FakeEmailSender` + `sql.sqlite.Memory` — tests full OTP issuance, brute-force lockout, expiry, cookie signing, session rotation, and allowlist enforcement in milliseconds without network or Cloudflare!

### Tables (`@derive(sql.Table)`)
- `auth_users(id, email UNIQUE, name, role, email_verified, created_at, updated_at)`
- `auth_sessions(id, user_id FK, token_hash UNIQUE, expires_at, ip_address, user_agent, created_at, updated_at)`
- `auth_otps(id, email, purpose, code_hash, attempts, max_attempts, expires_at, consumed_at, created_at)`

### Security Invariants (Matching or Improving on Current Better Auth Setup)
- **6-digit numeric OTP** generated via rejection-sampled CSPRNG (`WebCrypto`), stored **only as HMAC-SHA256(secret, email + ":" + otp)** (never plaintext in D1).
- **10-minute TTL** (`600s`), **max 5 attempts** before invalidation, single-use (`consumed_at` set atomically), email allowlist (`LOOM_ADMIN_EMAILS`) checked before sending OTP and on every authenticated request.
- **Session tokens:** 32 random bytes (base64url) stored in an `HttpOnly; SameSite=Lax; Path=/` cookie (`Secure` in HTTPS/prod), with only `SHA-256(token)` stored in `auth_sessions.token_hash`.
- **CSRF protection:** `Origin` / `Sec-Fetch-Site` validation on all mutating `/api/rpc/*` and `/api/auth/*` endpoints (reusing `blood-web`'s `web.check_csrf`).
- **Same-origin advantage:** Because Studio lives at `/studio/*` and API lives at `/api/*` on the **same Worker**, cookies never cross origins — eliminating the entire class of `*.workers.dev` cookie-forwarding issues.

---

## 7. Idiomatic Blood Monorepo Layout

Modeled directly on `anomalyco/blood`, `anomalyco/blood-web`, `anomalyco/blood-watch`, and `anomalyco/bloodshot`:

```text
loom/
├── workspace.blood              # toolchain: "0.0.25", members: ["pkg/*", "apps/*"], grants
├── package.lock                 # Pinned .Blood / .Git dependencies (sql, md, cbor, blood-web)
├── alchemy.run.ts               # Alchemy v2 Single Stack (D1, R2, Images, Email, 1 Worker + Assets)
├── package.json                 # Minimal root scripts wrapping Alchemy + blood CLI
├── migrations/                  # Generated SQLite/D1 migrations (from @derive(sql.Table))
├── host/
│   └── worker.mjs               # ~200 LOC Cloudflare Worker shim (CompiledWasm + CF bindings)
├── assets/
│   ├── studio.css               # Apple-inspired Studio design tokens + native <dialog>/motion CSS
│   └── web.css                  # Minimal NYT × Tumblr serif typography CSS
├── pkg/                         # Extractable, caps: [] pure Blood libraries
│   ├── loom_orm/                # ActiveRecord helpers, validation, revision hooks, D1/SQLite DDL gen
│   ├── loom_auth/               # Extractable Email OTP + Session + Cookie + CSRF auth package
│   ├── loom_wire/               # Shared Studio ↔ Worker binary RPC + Delivery JSON DTOs
│   ├── loom_schema/             # User-editable content models (Post, Page, Author, Globals)
│   ├── loom_cms/                # Core CMS services (Content, Revisions, Media, ApiKeys, Bootstrap)
│   └── loom_ui/                 # Extractable Apple-inspired UI components on blood-web View<Msg>
└── apps/
    ├── web/                     # Tier 0 (0 B JS/WASM) public website SSR views (NYT × Tumblr)
    ├── studio/                  # Tier 2 Studio WASM client (IslandHost, routes, editors, ⌘K)
    ├── worker/                  # Single Cloudflare Worker WASM entrypoint (all HTTP/SSR/RPC/Media)
    └── cli/                     # Native Blood CLI (`loom-cli build | migrate | verify | dev`)
```

### Capability Isolation by Package
- `pkg/loom_wire`, `pkg/loom_schema`, `pkg/loom_ui`, `apps/web`, `apps/studio`: **`caps: []`** (guaranteed zero host/IO leakage; compiles cleanly to browser `wasm32`!).
- `pkg/loom_orm`, `pkg/loom_auth`, `pkg/loom_cms`: **`caps: []`** (or `[.Clock]` if using `sql`'s clock); all DB/Email/R2/Images/Crypto access enters strictly via `needs { ... }` services so `blood test` runs 100% natively in-memory.
- `apps/worker`: `ffi: Ffi { symbols: ["bw_http_*", ...] }` (and `cf_*` imports if JSPI Spike #0 succeeds).
- `apps/cli`: native executable (`caps: [.Fs, .Process, .Env, .Stdio, .Clock]`) orchestrating `blood build --target wasm32-unknown-unknown --emit cdylib --release --opt z`, asset hashing, migration emission, and pre-deploy verification (matching `anomalyco/blood-watch/cli/`).

---

## 8. Feature-for-Feature Parity Matrix (Pass 1)

| Feature Area | Current TypeScript Loom | Blood Port (Pass 1 Parity) | Notes / Gaps |
| --- | --- | --- | --- |
| **Collections** | `pages`, `posts`, `authors` in shared `entries` JSON table | Per-type `@derive(sql.Table)` tables: `pages`, `posts`, `authors` + `ModelMeta` | Real SQL columns, FKs, and indexes; zero JSON blob overhead. |
| **Globals** | `site-settings`, `navigation` in `globals` table | Singleton `@derive(sql.Table)` tables `site_settings`, `navigation` | Strongly typed fields in D1. |
| **Field Types & Validation** | 11 field types (`text`, `textarea`, `slug`, `richText`, `number`, `boolean`, `select`, `date`, `media`, `relation`, `tags`, `json`) | All 11 field widgets in `pkg/loom_ui` + typed Blood validation in `pkg/loom_schema` | Shared validation between Studio WASM and Worker backend (same Blood fn!). |
| **Editorial Workflow** | `draft` / `published` / `archived`, auto-slug, search, status filter, pagination | Identical workflow + SQL `WHERE`/`LIKE`/`ORDER BY`/`LIMIT`/`OFFSET` | Uses `pkg/sql` parameterized `sql.where_all`. |
| **Revisions & Restore** | `entry_revisions` list & one-click restore | `revisions` table keyed by `(model_table, record_id, version)` + typed snapshot restore | Preserves full history across per-type tables. |
| **Bootstrap Seed** | Auto-seeds default posts, pages, authors, globals when empty | `loom_cms.bootstrap_if_empty()` runs on first visit / `POST /api/rpc/seed` | Uses Blood's `sql.batch()`. |
| **Media & Cloudflare Images** | R2 upload (25 MB limit), metadata edit (`alt`, `folder`), delete, `/media/:id?w=&h=&fit=&f=&q=` with `IMAGES` binding + image dimension inspection | Same R2 + `IMAGES` binding via Worker shim; image dimensions inspected in pure Blood (PNG/JPEG/WebP/GIF header parser — ~60 LOC) or `IMAGES.info()` | Studio multipart file upload uses a tiny `CMD_PORT` JS hook (`blood-dom.js` supports `CMD_PORT` natively!). |
| **Auth** | Better Auth Email OTP (6-digit, 10m TTL, 5 attempts), Cloudflare Email Service, `LOOM_ADMIN_EMAILS`, cookie sessions | `pkg/loom_auth` (pure Blood + WebCrypto + Cloudflare Email Service) | Extractable package; same-origin cookie on single Worker. |
| **Scoped API Keys** | Create (`loom_*` prefix, SHA-256 hash), list, revoke, `read:published` / `read:drafts` scopes | `api_keys` `@derive(sql.Table)` + WebCrypto SHA-256 verification | Exact parity with `Bearer` preview mode. |
| **Public Website (`apps/web`)** | TanStack Start NYT × Tumblr typographic site (`/`, `/journal`, `/journal/:slug`, `/:slug`) | **Tier 0 Blood SSR (`0 B JS`, `0 B WASM`)** + `pkg/md` GFM renderer + `assets/web.css` | Faster TTFB, zero hydration, zero client JS! |
| **Admin Studio (`apps/studio`)** | TanStack Start + `@ui-sdk/react` Apple-inspired UI: Dashboard, Collections list/search/filter, Entry editor + Markdown preview, Revisions drawer, Globals editor, Media library + picker modal, API keys, `⌘K` Command Palette, OTP sign-in, Toasts | Single `studio.wasm` (`blood-web` `IslandHost`) + `pkg/loom_ui` + `assets/studio.css` (Apple tokens, reduced-motion, reduced-transparency, native `<dialog>` top-layer modals, instant `⌘K` palette) | Biggest UI engineering investment (rebuilding ~10 accessible primitives in `pkg/loom_ui`). |
| **Delivery API** | `GET /api/content/:collection`, `/:slug`, `/api/globals/:slug`, `/media/:id` with public CORS | Identical JSON endpoints + CORS headers from the same Worker | External frontend drop-in compatible. |
| **IaC & Auto-Deploy** | Alchemy v2 (`alchemy.run.ts`) + GitHub Actions (`.github/workflows/deploy.yml`) | Alchemy v2 (`alchemy.run.ts`, single `Worker` with `bundle: false` + `assets`) + GH Actions installing `blood` + `lld` | Simpler stack (1 Worker instead of 3). |

---

## 9. Risk Register & Mitigations

| # | Risk | Severity | Mitigation |
| --- | --- | --- | --- |
| 1 | **Blood pre-alpha compiler / ownership bugs** (`v0.0.25` is days old; `wasm32` codegen edges) | High | Pin exact `toolchain: "0.0.25"` in `workspace.blood`; keep files small (<500 LOC) and modular; run `blood check && blood test` after every slice; report compiler bugs upstream to `anomalyco/blood`. |
| 2 | **JSPI (`WebAssembly.Suspending`) behavior in `workerd`** may not yet work seamlessly with Blood's LLVM `wasm32` output | High | **Validate first in Spike #0 (20 mins)** before writing app code. Keep Option B (extended zero-import `blood-worker.js` step machine) ready as a proven fallback. |
| 3 | **Studio WASM binary size** (`crud.wasm` is 74 KB br; full Studio with Markdown preview + all editors may reach 120–180 KB br) | Medium | Compile with `--release --opt z`, run `wasm-opt -Oz` (Binaryen) in `loom-cli build`, keep `pkg/md` on the server (render preview via RPC or lightweight preview) if `md` bloats `studio.wasm`, and serve `studio.<hash>.wasm` with `immutable` edge caching. |
| 4 | **`blood-dom.js` binary fetch / multipart upload / native `<dialog>` gaps** | Medium | `blood-web` already ships `CMD_PORT` / opaque hooks (`c5a0403`) specifically for small browser APIs outside DOM patching! Use a tiny (~50 LOC) port hook for `dialog.showModal()`/`close()`, `FormData` file upload to `/api/media`, and binary `ArrayBuffer` RPC fetch. |
| 5 | **Blood crypto is unaudited** | Critical | Never use `std.crypto` / `pkg/crypto` for auth tokens, OTPs, or password/key hashing in production. Always route CSPRNG, SHA-256, and HMAC-SHA256 through Cloudflare Workers' native WebCrypto API. |
| 6 | **D1 transaction semantics** (D1 has no interactive `BEGIN`/`COMMIT` across separate JS calls) | Medium | Map multi-statement atomic writes (e.g., update row + insert revision) to `env.DB.batch([...])` via `sql.batch()`, never interactive `sql.tx` on D1. |
| 7 | **No HMR / dev server in `blood-web`** | Low | `loom-cli dev` watches `pkg/` and `apps/`, runs incremental `blood build` (sub-second checks via `.blood/store`!), and writes to `dist/worker/` which Alchemy v2's `watchPrebuiltWorkerBundle` hot-reloads automatically. |

---

## 10. Recommended Phased Execution Plan

1. **Phase 0 — Toolchain & Vertical Spike (Day 1, ~1–2 hours)**
   - Install `blood` `0.0.25` locally (`curl -fsSL https://blood-lang.org/install.sh | sh`) and verify `blood build --target wasm32-unknown-unknown --emit cdylib` with `/opt/homebrew/bin/wasm-ld`.
   - **Spike #0:** Build a minimal single Alchemy v2 `Worker` (`bundle: false` + `assets` + `D1`) running a Blood `worker.wasm` that executes a real D1 query (`SELECT 1`) and renders a Tier 0 HTML page + a Tier 2 `blood-web` counter island. Test **Option A (JSPI)** first; fall back to **Option B (step-based `WorkerAction`)** if `workerd` rejects JSPI.
2. **Phase 1 — Idiomatic Monorepo Skeleton & `pkg/loom_orm` + `pkg/loom_schema`**
   - Create `workspace.blood`, `pkg/loom_orm`, `pkg/loom_schema` (`Post`, `Page`, `Author`, `SiteSettings`, `Navigation` with `@derive(sql.Table)`), and `apps/cli` (`migrate` + `build` + `verify`).
   - Prove 100% native `blood test` pass against `sql.sqlite.Memory`.
3. **Phase 2 — Extractable `pkg/loom_auth` & `pkg/loom_cms` + `pkg/loom_wire`**
   - Implement Email OTP + Cookie Sessions + Allowlist + CSRF in `pkg/loom_auth` (tested natively with fake Crypto/Email + `sql.sqlite.Memory`).
   - Implement Content CRUD, Revisions, Media, API Keys, and Bootstrap Seeding in `pkg/loom_cms` + typed binary RPC/JSON codecs in `pkg/loom_wire`.
4. **Phase 3 — Single Worker Backend + Tier 0 Public Website (`apps/worker` + `apps/web`)**
   - Wire `host/worker.mjs` (D1, R2, Images, Email, WebCrypto) + `apps/worker` routes (`/`, `/journal/*`, `/:slug`, `/api/content/*`, `/api/globals/*`, `/media/:id`, `/api/auth/*`, `/api/rpc/*`).
   - Port the minimal NYT × Tumblr public website to Tier 0 SSR (`0 B JS`, `0 B WASM`) using `pkg/md` + `assets/web.css`.
5. **Phase 4 — `pkg/loom_ui` & Studio WASM (`apps/studio`)**
   - Build Apple-inspired `pkg/loom_ui` primitives on `web.View<Msg>` (preserving all Apple motion/material/accessibility standards from `AGENTS.md`: native `<dialog>`, reduced-motion, reduced-transparency, instant `⌘K` Spotlight, semantic `<button>`s).
   - Implement Studio screens (OTP Sign-In, Dashboard, Collections list/filter/search, Entry Editor + Revisions, Globals, Media Library + Picker, API Keys) compiling to a single shared `studio.wasm`.
6. **Phase 5 — Visual Verification, Single-Worker Deploy & Cleanup**
   - Verify Studio and Web live in `agent-browser` (screenshots + bounding boxes + zero console/WASM trap errors).
   - Deploy the single Blood Worker to Cloudflare `prod` via Alchemy v2, update `.github/workflows/deploy.yml` and `AGENTS.md`, and remove the legacy TypeScript packages once parity is confirmed.

---

## 11. Primary Sources Cited

- [`anomalyco/blood`](https://github.com/anomalyco/blood) (`dev`, `v0.0.25`): `README.md`, `AGENTS.md`, `docs/targets.md`, `docs/guide/effects.md`, `docs/guide/packages.md`, `docs/guide/ffi.md`, `pkg/README.md`, `pkg/sql/README.md`, `pkg/sql/db.blood`, `pkg/sql/table.blood`, `pkg/sql/migrate.blood`, `pkg/sql/derive_table_tests.blood`, `pkg/sql/derive/schema.blood`, `pkg/md/README.md`, `pkg/cbor/README.md`, `pkg/http/derive_api_tests.blood`, `std/meta/derive.blood`.
- [`anomalyco/blood-web`](https://github.com/anomalyco/blood-web) (`dev`, commit `0cad9e7`): `README.md`, `AGENTS.md`, `workspace.blood`, `docs/research.md`, `pkg/web/worker.blood`, `pkg/web/op.blood`, `pkg/web/route.blood`, `pkg/web/cmd.blood`, `pkg/web/island.blood`, `js/blood-worker.js`, `js/blood-dom.js`, `examples/blood-lang/worker/worker.blood`, `examples/blood-lang/site/main.blood`, `examples/crud/{crud,model,reduce,package}.blood`.
- [`anomalyco/blood-watch`](https://github.com/anomalyco/blood-watch): `README.md`, `workspace.blood`, `wrangler.jsonc`.
- [`anomalyco/bloodshot`](https://github.com/anomalyco/bloodshot), [`anomalyco/baku`](https://github.com/anomalyco/baku), [`context-dot-dev/blood-browser`](https://github.com/context-dot-dev/blood-browser), [`danielwh2/dormer`](https://github.com/danielwh2/dormer): `workspace.blood` layouts.
- Local Alchemy v2 Cloudflare provider sources:
  - [`Prebuilt.d.ts`](file:///Users/spencer/Developer/loom/node_modules/@alchemy.run/cloudflare/lib/Workers/Sources/Prebuilt.d.ts) & [`Prebuilt.js`](file:///Users/spencer/Developer/loom/node_modules/@alchemy.run/cloudflare/lib/Workers/Sources/Prebuilt.js)
  - [`Assets.d.ts`](file:///Users/spencer/Developer/loom/node_modules/@alchemy.run/cloudflare/lib/Workers/Assets.d.ts)
  - [`Worker.d.ts`](file:///Users/spencer/Developer/loom/node_modules/@alchemy.run/cloudflare/lib/Workers/Worker.d.ts)
- Current Loom reference sources: [`alchemy.run.ts`](file:///Users/spencer/Developer/loom/alchemy.run.ts), [`loom.config.ts`](file:///Users/spencer/Developer/loom/packages/schema/src/loom.config.ts), [`schema.ts`](file:///Users/spencer/Developer/loom/packages/db/src/schema.ts), [`admin.ts`](file:///Users/spencer/Developer/loom/apps/api/src/http/routes/admin.ts), [`delivery.ts`](file:///Users/spencer/Developer/loom/apps/api/src/http/routes/delivery.ts), [`auth.ts`](file:///Users/spencer/Developer/loom/apps/api/src/services/auth.ts), [`media.ts`](file:///Users/spencer/Developer/loom/apps/api/src/services/media.ts).
