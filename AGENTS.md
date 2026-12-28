# Loom — Agent & Engineering Guide (Blood Edition)

Loom is a self-hosted **Cloudflare CMS** monorepo template written **full-stack in Blood** (`0.0.25`) — backend, public website, editorial Studio, binary wire protocol, ActiveRecord ORM, and Email OTP auth — deployed as a **single Cloudflare Worker** managed by **Alchemy v2**.

## Monorepo Map

| Path              | Package        | Responsibility                                                                                                   |
| ----------------- | -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `workspace.blood` | root           | Blood workspace (`toolchain: "0.0.25"`) and transitive capability grants                                         |
| `alchemy.run.ts`  | root           | Single Stack Alchemy v2 IaC (D1, R2, Images, Email, and one prebuilt `Worker` + edge `Assets`)                   |
| `host/worker.mjs` | host shim      | ~280 LOC Cloudflare Worker JSPI bridge (bounded WASM pool + D1, R2, Images, Email, audited WebCrypto)            |
| `migrations/`     | D1 SQL         | Forward-only SQLite migrations generated from `@derive(sql.Table)` models via `loom-cli migrate`                 |
| `pkg/loom_wire`   | `loom_wire`    | Shared `caps: []` DTOs and `LOOM` v1 binary RPC codec (`StudioReq` / `StudioRes`) for Studio WASM + Edge Worker  |
| `pkg/loom_orm`    | `loom_orm`     | Extractable minimal ActiveRecord helpers, validation, cross-model `revisions` table, and DDL builder on `pkg/sql`|
| `pkg/loom_schema` | `loom_schema`  | Code-first per-type `@derive(sql.Table)` models (`Page`, `Post`, `Author`, `SiteSettings`, `Navigation`, etc.)   |
| `pkg/loom_auth`   | `loom_auth`    | Standalone extractable Email OTP + Cookie Session + RBAC + CSRF package (parameterized over `Crypto`/`Email`)    |
| `pkg/loom_cms`    | `loom_cms`     | Core CMS domain services (ActiveRecord CRUD, field/tag filtering, revision restore, globals, R2 media, scoped keys)|
| `pkg/loom_agent`  | `loom_agent`   | Extractable Agent-Native MCP JSON-RPC 2.0 server (`POST /api/mcp`), `/llms.txt`, and `/.well-known/loom-agent.json`|
| `pkg/loom_ui`     | `loom_ui`      | Extractable Apple-inspired UI component kit built on `blood-web` (`web.View<Msg>`)                               |
| `apps/web`        | `loom_web`     | Ultra-minimal NYT × Tumblr Tier 0 SSR public website (**0 B JS, 0 B WASM**, `pkg/md` GFM prose)                  |
| `apps/studio`     | `loom_studio`  | Full editorial Admin Studio SPA compiled to a single zero-import `studio.wasm` (`blood-web` `IslandHost`)        |
| `apps/worker`     | `loom_worker`  | Single Cloudflare Worker `worker.wasm` routing Web SSR, Studio, `/api/rpc`, `/api/mcp`, `/api/content/*`, `/media/*`|
| `apps/cli`        | `loom_cli`     | Native Blood CLI (`migrate`, `stage` including recursive `public/`, `verify`)                                    |

## Anti-Slop Rules (Strictly Enforced)

1. **Idiomatic Blood `0.0.25` only — zero `unsafe`.**
   - Always declare explicit visibility (`pub` / `priv`) and explicit capability ceilings (`caps: [...]`) in every `package.blood`.
   - Keep library packages under `pkg/` cleanly extractable (no `pub fn main()`, no concrete Cloudflare host glue; depend strictly on open `service` traits).
   - Never use `std.crypto`, `pkg/crypto`, or `pkg/jwt` in production auth paths (Blood's pre-alpha crypto is unaudited). Production crypto MUST route through `loom_auth.Crypto` backed by Cloudflare Workers' native WebCrypto (`host/worker.mjs`).
2. **Per-Type ActiveRecord Tables on Cloudflare D1.**
   - Every content collection and singleton global defines its own `@derive(sql.Table)` struct in `pkg/loom_schema/models.blood` — never fall back to a shared generic JSON blob table.
   - Regenerate migrations via `pnpm migrate` (`loom-cli migrate`) and keep `migrations/` forward-only for Alchemy v2's D1 migrator.
   - Test all ORM, Auth, and CMS logic natively via `blood test` against `sql.sqlite.Memory` (zero Cloudflare mocks needed).
3. **Single Cloudflare Worker + Bounded JSPI Pool.**
   - Keep `worker.wasm` + `host/worker.mjs` behind Alchemy v2's `bundle: false` prebuilt Worker provider and static assets in `dist/public/assets/` (`assets: { directory: "dist/public", runWorkerFirst: false }`).
   - Never share a single `WebAssembly.Instance` concurrently across suspended JSPI calls — always acquire/release through the bounded pool in `host/worker.mjs` and discard poisoned instances on traps.
4. **Two-Layer Visual & Motion Craft (`assets/studio.css`, `assets/web.css`).**
   - **Public Website (`apps/web`, `assets/web.css`)**: Tier 0 (`0 B JS`, `0 B WASM`), pure white paper (`#ffffff`), crisp black ink (`#111111`), Newsreader serif masthead/headlines/prose, thin `1px` hairlines, zero decorative chrome.
   - **Studio (`pkg/loom_ui`, `apps/studio`, `assets/studio.css`)**: Apple-inspired precision minimalism — `#f5f5f7` canvas, pure white surfaces with `rgba(0,0,0,0.08)` borders, `#0071e3` system blue, frosted glass sidebar/modals, explicit compositor transitions (never `transition: all`), `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`, pointer-gated hovers, semantic `<button type="button">` controls, keyed conditional action groups, and instant `0ms` `⌘K` Spotlight (`data-instant=""`).
5. **Single Agent Doc Source of Truth.**
   - Always edit `AGENTS.md` — keep `CLAUDE.md` as a 1-line `@AGENTS.md` link.

## Required Verification Gate

Before finishing any task, ensure every check passes with zero errors:

```bash
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="/opt/homebrew/opt/llvm/bin/clang"
export BLOOD_WASM_LD="/opt/homebrew/bin/wasm-ld"

blood pkg fetch  # required once on fresh checkouts to populate provenance receipts from package.lock
blood check      # typecheck + capability/borrow verification across all workspace members
blood lint       # Blood linter across workspace (must be 0 findings)
blood test       # native test suite (wire, ORM, ActiveRecord D1 schema, Auth OTP, CMS, UI, Tier 0 Web, Studio)
pnpm build       # compiles loom-cli, emits D1 migrations, stages assets, builds studio.wasm & worker.wasm, runs verify
```

For UI, layout, modal, or CSS changes, also run a live visual check with `agent-browser` against `pnpm dev` (screenshots + bounding-box checks + zero console/WASM errors). See `docs/agents/visual-verification.md`.

## Agent Skills & Docs

- **Architecture & Blood `0.0.25` Handbook**: `docs/architecture.md` (single-Worker topology, JSPI pool contract, `blood-web` idioms, gotchas).
- **Agent-Native Roadmap & Airtable Migration Playbook**: `docs/roadmap-agent-native.md` (dynamic Tier 0 SSR + edge caching, GoodAuth v2, MCP agent surface, full Cloudflare primitives, Airtable-to-Blood port steps).
- **Ubiquitous Vocabulary**: `GLOSSARY.md` (single-context domain layout per `docs/agents/domain.md`).
- **Visual Verification**: `docs/agents/visual-verification.md`.
- **Issue Tracker**: GitHub Issues in `mastery-la/loom` via `gh` CLI (`docs/agents/issue-tracker.md`).
- **Original Port Research**: `docs/research/blood-lang-port.md`.
- **Repo Skills (`.agents/skills/`)**: `loom-blood-patterns`, `loom-cloudflare-stack`, `loom-content-schema`, `loom-ui-design`, plus `apple-design`, `emil-design-eng`, `frontend-design`, `web-design-guidelines`.
