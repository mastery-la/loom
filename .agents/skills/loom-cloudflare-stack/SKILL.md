---
name: loom-cloudflare-stack
description: Manage Cloudflare resources, the single Blood WASM Worker, JSPI host bridge, and D1 SQLite migrations in Loom's Alchemy v2 stack.
---

# Alchemy v2 Single-Worker Blood Stack & Cloudflare Operations

## Single Stack Rules (`alchemy.run.ts`)

- All Cloudflare resources (D1 `LoomDb`, R2 `LoomMedia`, Images `IMAGES`, Email `LoomEmail`, and the single prebuilt Worker `Loom`) live in root `alchemy.run.ts`.
- Anchor every path with `path.resolve(import.meta.dirname, ...)` — never rely on `process.cwd()`.
- Keep `Worker("Loom", { main: ".../dist/worker/worker.mjs", bundle: false, assets: { directory: ".../dist/public", runWorkerFirst: false } })` so static assets (`/assets/studio.wasm`, `/assets/studio.css`, `/assets/web.css`, `/assets/blood-dom.min.js`, `/assets/loom-upload.js`) are served directly by Cloudflare Edge Assets while dynamic routes hit `worker.wasm`.
- Keep `Output.interpolate` when composing derived URLs (e.g. `Output.interpolate\`${loom.url}/studio\``).

## Host JSPI Bridge (`host/worker.mjs`)

- Never share a single `WebAssembly.Instance` concurrently across suspended JSPI calls. Always acquire/release through the bounded WASM instance pool in `host/worker.mjs` and discard poisoned instances if a trap occurs.
- Production cryptography (`loom_auth.Crypto`) MUST execute via Cloudflare Workers' native WebCrypto (`crypto.subtle` / `crypto.getRandomValues`) in `host/worker.mjs` — never swap in unaudited Blood `std.crypto` / `pkg/crypto` / `pkg/jwt`.

### Adding a New Cloudflare Binding (KV, Queues, Workflows, Vectorize, AI, Durable Objects)

1. Provision the resource in `alchemy.run.ts` and bind it in `Worker("Loom", { env: { ... } })`.
2. Add a `WebAssembly.Suspending(async (...) => { ... })` import (plus a sync `cf_*_take` copy helper if variable-length) to `imports.env` in `host/worker.mjs`.
3. Declare the import in `extern service CfHost` (`apps/worker/host.blood`), expose it via an open `service` trait in `pkg/` (so `blood test` can fake it natively), and provide the layer inside `bw_handle_http`.

## Updating D1 Schema & Migrations

1. Edit `@derive(sql.Table)` models in `pkg/loom_schema/models.blood` and DDL in `pkg/loom_schema/active_record.blood`.
2. Regenerate migrations:
   ```bash
   pnpm migrate
   ```
3. Keep `migrations/` forward-only once deployed to production D1 (`__alchemy_migrations` tracks applied SQL files).
4. Run `pnpm build` (compiles `loom-cli`, emits migrations, stages assets, compiles `studio.wasm` and `worker.wasm`, and runs `loom-cli verify`).

## Build & Deploy Commands

```bash
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="/opt/homebrew/opt/llvm/bin/clang"
export BLOOD_WASM_LD="/opt/homebrew/bin/wasm-ld"

blood check && blood lint && blood test
pnpm build
pnpm dev          # local single Worker + D1 + R2 + Images + Email
pnpm deploy:prod  # deploys to Cloudflare prod with remote Alchemy state
```
