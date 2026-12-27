---
name: loom-cloudflare-stack
description: Manage Cloudflare resources, TanStack Start apps, and Drizzle v1 D1 migrations in Loom's Alchemy v2 Single Stack monorepo.
---

# Alchemy v2 Single Stack & Cloudflare Operations

## Single Stack Rules (`alchemy.run.ts`)

- All Cloudflare resources (D1, R2, Images, Email, KV, Queues, Workers, Vite websites) live in root `alchemy.run.ts`.
- Anchor every path with `path.resolve(import.meta.dirname, ...)` — never rely on `process.cwd()`.
- Pass in-memory outputs (`api.url.as<string>()`) directly to downstream Vite apps (`LoomStudio`, `LoomWeb`) via `env`.
- Include sibling workspace package globs in `memo.include` (with `lockfile: true`) whenever a Vite app imports workspace packages.

## Adding a Drizzle Table or Column

1. Edit `packages/db/src/schema.ts`.
2. Generate a Drizzle v1 folder migration:
   ```bash
   pnpm db:generate
   ```
3. Verify a new `packages/db/migrations/<timestamp>_<name>/migration.sql` folder was created (never a `meta/_journal.json` file).
4. Restart `pnpm dev` (or run `pnpm deploy`) — Alchemy applies pending migrations automatically via `__alchemy_migrations`.

## Adding Another TanStack Start App

1. Scaffold under `apps/<name>` with `vite.config.ts` using `cloudflare({ viteEnvironment: { name: "ssr" } })`, `tanstackStart()`, `tailwindcss()`, `viteReact()`.
2. Do **not** add `wrangler.jsonc` or `wrangler.toml` (`@cloudflare/vite-plugin@2` rejects them).
3. Register `Cloudflare.Website.Vite("MyApp", { rootDir: path.resolve(import.meta.dirname, "apps/<name>"), ... })` in `alchemy.run.ts`.
