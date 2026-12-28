# Loom Architecture & Fresh-Agent Engineering Handbook

This document is the fast-start technical reference for any engineer or fresh AI agent session working on Loom—or using Loom as a template for a new full-stack Blood + Cloudflare project.

## 1. System Topology (Single Worker, One Origin)

Loom compiles the entire CMS—public website, editorial Studio, ActiveRecord ORM, auth, API, and media delivery—into a **single Cloudflare Worker** managed by **Alchemy v2** (`alchemy.run.ts`):

```text
Browser / API Client / AI Agent
        │
        ▼
Cloudflare Edge (single origin)
  ├── /assets/* & /*          ──► Edge Static Assets (dist/public/: assets/* + staged public/**)
  └── all dynamic routes      ──► dist/worker/worker.mjs (host/worker.mjs JSPI shim)
                                      │  bounded pool (MAX_POOL = 4)
                                      ▼
                                  dist/worker/worker.wasm (apps/worker)
                                      ├── /, /journal, /:slug     ──► apps/web (Tier 0, 0 B JS, ETag/304)
                                      ├── /studio, /studio/*      ──► Studio HTML shell
                                      ├── POST /api/rpc           ──► LOOM v1 binary RPC (Studio)
                                      ├── POST /api/mcp           ──► MCP JSON-RPC 2.0 Agent Server (Bearer key)
                                      ├── POST /api/admin/media   ──► Multipart upload -> R2 + D1 (cookie or Bearer media:write)
                                      ├── GET  /api/content/*     ──► Public Delivery API (CORS, ETag, ?field=&value=&q=)
                                      ├── GET  /api/globals/*     ──► Public Globals API (CORS, ETag)
                                      ├── GET  /api/schema        ──► Schema Manifest JSON
                                      ├── GET  /llms.txt          ──► Dynamic Markdown index for AI agents
                                      ├── GET  /.well-known/loom-agent.json ──► Agent discovery manifest
                                      ├── GET  /sitemap.xml       ──► Dynamic XML sitemap
                                      ├── GET  /api/health        ──► Health probe
                                      └── GET  /media/:id?w=&h=   ──► WorkerReply.MediaStream -> R2 + CF Images
```

### Cloudflare Bindings (`alchemy.run.ts`)

| Binding | Resource | Purpose |
| --- | --- | --- |
| `DB` | `D1.Database("LoomDb")` | Per-type ActiveRecord SQLite tables migrated from `migrations/` |
| `MEDIA` | `R2.Bucket("LoomMedia")` | Raw uploaded media blobs (and future scheduled backups) |
| `IMAGES` | `Images.Images("IMAGES")` | On-the-fly AVIF/WebP resize/fit transforms in `serveMediaStream` |
| `EMAIL` | `Email.SendEmail("LoomEmail")` | Production OTP delivery via Cloudflare Email Service |
| `BETTER_AUTH_SECRET` | `ConfigRedacted` | HMAC-SHA256 signing secret for `loom_auth` OTPs |
| `LOOM_ENV` | `"production"` / `"development"` | Controls secure cookies, real email vs dev OTP banner |
| `LOOM_ADMIN_EMAILS` | CSV allowlist | Restricts Studio access in production (empty = open in local dev) |
| `LOOM_FROM_EMAIL` | Sender address | Verified Cloudflare Email Service sender |

## 2. Workspace Package Graph & Extractability

Every package declares explicit capability ceilings (`caps: [...]`) in its `package.blood`. Packages under `pkg/` have **zero Cloudflare host glue** and **zero `main()`** so they can be extracted into standalone Blood libraries:

```text
pkg/loom_wire   (caps: [])         Shared DTOs + LOOM v1 binary codec
       │
       ├──► pkg/loom_orm    (caps: [.Clock])   ActiveRecord helpers, validation, revisions, DDL builder
       │          │
       │          ├──► pkg/loom_schema (caps: [.Clock])  @derive(sql.Table) models + manifest + queries
       │          └──► pkg/loom_auth   (caps: [.Clock])  GoodAuth: Email OTP + Cookie sessions + CSRF
       │                     │
       │                     ▼
       │               pkg/loom_cms    (caps: [.Clock])  CRUD, field filtering, revisions, globals, R2 media, scoped keys
       │                     │
       │                     ▼
       │               pkg/loom_agent  (caps: [.Clock])  MCP JSON-RPC 2.0 server, /llms.txt, /.well-known/loom-agent.json
       │
       └──► pkg/loom_ui     (caps: [])         Apple-inspired blood-web component primitives

apps/web        (caps: [.Clock])   Tier 0 SSR website (0 B JS, pkg/md GFM)
apps/studio     (caps: [])         Tier 2 Studio SPA -> studio.wasm (307 KB raw)
apps/worker     (caps: [.Clock])   Single Worker router + extern service CfHost -> worker.wasm (759 KB raw)
apps/cli        (caps: [.Fs, .Stdio]) Native CLI: migrate, stage, verify
```

### Native Testing Without Mocks

Because `pkg/loom_orm`, `pkg/loom_schema`, `pkg/loom_auth`, and `pkg/loom_cms` depend only on open `service` traits (`sql.Db`, `loom_auth.Crypto`, `loom_auth.EmailSender`, `loom_auth.WallClock`, `loom_cms.MediaStore`), `blood test` runs every unit and integration test natively against `sql.sqlite.Memory` in milliseconds—zero Cloudflare mocks or workerd needed.

## 3. Host ↔ WASM JSPI Contract (`host/worker.mjs` ↔ `apps/worker/host.blood`)

Blood `0.0.25` compiles `apps/worker` to freestanding `wasm32-unknown-unknown` (`--emit cdylib --release --opt z`). Cloudflare Workers supports WebAssembly JSPI natively (`WebAssembly.Suspending` + `WebAssembly.promising`), letting synchronous Blood code `await` async D1/R2/Email/WebCrypto bindings transparently.

### Critical Concurrency Invariant

**Never share a single `WebAssembly.Instance` concurrently across suspended JSPI calls.** A suspended JSPI stack owns the instance's linear-memory shadow stack; re-entering the same instance corrupts memory.

`host/worker.mjs` enforces this via:
1. **Bounded Pool (`MAX_POOL = 4`)**: `acquireSlot()` pops an idle instance, spawns one up to `MAX_POOL`, or queues in `waiters`.
2. **Poison-on-Trap**: If `slot.handle(...)` throws/traps, `releaseSlot(slot, true)` discards the instance and decrements `createdCount` so subsequent requests never touch corrupted state.
3. **Host Buffer Handshake**: Async calls that return variable-length payloads (`cf_d1_call`, `cf_r2_get`) store the encoded buffer on `slot` and return its byte length (or negative error code). Blood allocates an exact-sized `Vec<u8>` and calls synchronous `cf_d1_take` / `cf_r2_take` to copy bytes into linear memory.
4. **Binary Framing**: All request, response, D1 parameter/row, and `MediaStream` frames use compact little-endian length-prefixed encoding (`BinWriter`/`BinReader` in JS, `push_str_lp`/`read_str_lp` in Blood).

### Adding a New Cloudflare Binding (3-Step Recipe)

To expose a new Cloudflare primitive (e.g. KV, Queues, Workflows, Vectorize, Workers AI, Durable Objects) to Blood:
1. **Provision in `alchemy.run.ts`**: Declare the resource and pass it in `Worker("Loom", { env: { MY_BINDING: ... } })`.
2. **Bridge in `host/worker.mjs`**: Add `cf_<name>: new WebAssembly.Suspending(async (...) => { ... })` (plus `cf_<name>_take` if variable-length) inside `spawnSlot()`'s `imports.env`.
3. **Wrap in Blood (`apps/worker/host.blood`)**: Declare the `extern service CfHost` function, implement a clean Blood `service` trait (defined in `pkg/` so tests can fake it), and provide the layer inside `bw_handle_http`.

## 4. Two-Layer Frontend Architecture (`blood-web`)

### Tier 0 Public Website (`apps/web`, `assets/web.css`)
- Uses `web.View.render_html(view, .Static)` and `pkg/md` (GFM Markdown).
- **Invariant**: Zero `<script>` tags, zero WASM downloads, pure white `#ffffff` paper, `#111111` ink, `Newsreader` serif, single `680px` reading measure.

### Tier 2 Admin Studio (`apps/studio`, `pkg/loom_ui`, `assets/studio.css`)
- Compiles to a freestanding zero-import `studio.wasm` exposing `bw_open`, `bw_mount`, `bw_resume`, `bw_event`, `bw_notify`, `bw_flush`, `bw_close`, and `bw_root`.
- Hydrated by `assets/blood-dom.min.js` (zero framework runtime, direct DOM opcodes).
- Communicates with the Worker via `POST /api/rpc` using `LOOM` v1 binary framing (`pkg/loom_wire`), except multipart file uploads which use `assets/loom-upload.js` (`blood-dom` hook contract: `export default { mounted(el, ctx) { ctx.push(ev, data) }, destroyed(el) {} }`).
- **Keying rule**: Whenever conditional sibling buttons appear/disappear next to styled buttons (e.g. `Revisions` next to `Save`), wrap each sibling in a keyed `v.span { v => v.key("...") }` so `blood-dom` never reuses a node with stale classes.

## 5. Build, Verify & Deploy Pipeline

```bash
# Required env vars on macOS Homebrew LLVM (Linux CI uses clang + wasm-ld)
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="/opt/homebrew/opt/llvm/bin/clang"
export BLOOD_WASM_LD="/opt/homebrew/bin/wasm-ld"

# Fresh checkout (populates Blood package provenance receipts from package.lock)
pnpm install
blood pkg fetch

# Required verification gate (must be 0 errors, 0 lint findings)
blood check
blood lint
blood test
pnpm build       # loom-cli -> migrate -> stage -> studio.wasm -> worker.wasm -> verify

# Local dev & production deploy
pnpm dev         # http://localhost:1337/ (Web) and http://localhost:1337/studio (Studio)
pnpm deploy:prod # Alchemy v2 remote-state deploy to Cloudflare prod
```

## 6. Hard-Won Blood `0.0.25` & Alchemy v2 Notes

- **Pin Blood `0.0.25` explicitly on install**: `curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.25` (newer Blood versions reject older `workspace.blood` pins unless overridden).
- **Always run `blood pkg fetch`** on clean checkouts/CI before `blood check`.
- **Float bits**: Use `std.f64.to_bits` / `std.f64.from_bits` (not `std.bits.*`).
- **Intentional wrapping arithmetic** (e.g. FNV hashes): Annotate with `@overflow(wrap)`.
- **`blood-web` View API**: `v.a(href) { ... }`, `v.img(src, alt) { ... }`, `v.time_el { ... }`, `v.disabled(bool)`, `v.value_prop(val)`. For generic `<Msg>` helpers that would otherwise borrow locals into closures, use explicit `v.open("tag")` / `v.close()`.
- **`blood lint` strictness**: Avoid abbreviated parameter names like `cfg` (`banned_knob_name`—use `config`); group consecutive `str` parameters into small structs; derive `@derive(Copy)` on small value structs; avoid catch-all `_` error arms when specific variants are known.
- **Alchemy v2 static assets**: Set `assets: { directory: "dist/public", runWorkerFirst: false }` so `dist/public/assets/*` serves at `/assets/*` directly from Cloudflare Edge Assets.
- **Alchemy v2 `Output` interpolation**: Use `Output.interpolate\`${loom.url}/studio\`` instead of plain JS template strings on `Output` values.
- **Never use Blood pre-alpha crypto in production**: Route all production randomness, SHA-256, and HMAC-SHA256 through `loom_auth.Crypto` backed by Cloudflare Workers' audited WebCrypto (`crypto.subtle` / `crypto.getRandomValues`).
