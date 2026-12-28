# Loom (Blood Edition)

Self-hosted **Cloudflare CMS** monorepo template written **full-stack in [Blood](https://blood-lang.org)** — backend, ActiveRecord SQLite/D1 ORM, Email OTP authentication, binary wire protocol, Tier 0 public website, and Tier 2 WebAssembly Admin Studio — deployed as a **single Cloudflare Worker** with **Alchemy v2**.

## Architecture

- **One Cloudflare Worker, one origin:** `apps/worker` (`worker.wasm`, ~766 KB raw) + a ~280-line JSPI host shim (`host/worker.mjs`) serve everything:
  - `/`, `/journal`, `/journal/:slug`, `/:slug` — **Tier 0 public website** (`0 B JS`, `0 B WASM`, GFM Markdown via `pkg/md`, NYT × Tumblr serif typography).
  - `/studio`, `/studio/*` — **Tier 2 Apple-inspired Studio SPA** (`studio.wasm`, ~306 KB raw + `blood-dom.min.js`) communicating over the `LOOM` v1 binary RPC wire protocol (`/api/rpc`).
  - `/api/content/*`, `/api/globals/*` — Public JSON Content Delivery API with CORS and scoped Bearer `read:drafts` preview.
  - `/media/:id?w=&h=&fit=&f=&q=` — R2 media delivery with on-the-fly Cloudflare Images edge transforms.
- **Per-type ActiveRecord tables in Cloudflare D1:** Collections (`pages`, `posts`, `authors`) and singleton globals (`site_settings`, `navigation`) each live in their own typed SQLite table generated from `@derive(sql.Table)` structs in `pkg/loom_schema`.
- **Extractable Blood packages (`pkg/`):** Pull individual libraries directly into other Blood projects via Git:
  - `pkg/loom_auth` — Email OTP + Cookie Sessions + Allowlist + CSRF (audited WebCrypto in production, deterministic test layer in `blood test`).
  - `pkg/loom_orm` — ActiveRecord validation, cross-model revision history, and D1 DDL builder on `pkg/sql`.
  - `pkg/loom_ui` — Apple-inspired UI primitives on `anomalyco/blood-web`.
  - `pkg/loom_wire` — Pure-Blood `LOOM` v1 binary RPC codec + shared DTOs.

## Prerequisites

- [Blood](https://blood-lang.org) `0.0.25` (`curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.25`)
- LLVM `clang` + `wasm-ld` (`brew install llvm lld` on macOS)
- Node.js `>= 22.12` + `pnpm` (for Alchemy v2 IaC)

## Local Development

```bash
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="/opt/homebrew/opt/llvm/bin/clang"   # macOS Homebrew LLVM
export BLOOD_WASM_LD="/opt/homebrew/bin/wasm-ld"

pnpm install
blood pkg fetch  # populates Blood package cache from package.lock
pnpm build       # compiles loom-cli, emits migrations, builds studio.wasm & worker.wasm, verifies artifacts
pnpm test        # runs full native Blood test suite against in-memory SQLite
pnpm dev         # boots local single Cloudflare Worker + D1 + R2 + Images via Alchemy v2
```

Open:
- **Public website:** `http://localhost:1337/`
- **Loom Studio:** `http://localhost:1337/studio` (enter any email locally; the 6-digit dev OTP appears right in the sign-in banner and terminal log)

## Deploy to Cloudflare

```bash
pnpm build
pnpm deploy:prod
```

Configure optional production environment variables in `.env` or GitHub Actions secrets:
- `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- `ALCHEMY_STATE_TOKEN`, `ALCHEMY_PASSWORD` (for Alchemy v2 encrypted remote state)
- `BETTER_AUTH_SECRET` (32+ char HMAC signing secret for OTPs)
- `LOOM_ADMIN_EMAILS` (comma-separated allowlist)
- `LOOM_FROM_EMAIL` (verified Cloudflare Email Service sender)
- `LOOM_DOMAIN` (optional custom domain; defaults to `*.workers.dev`)
