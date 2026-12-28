# Loom

A self-hosted **Cloudflare CMS** monorepo template designed to be forked and shipped alongside your website in one TypeScript repository.

Loom brings together Cloudflare's native primitives with a clean, extensible stack:

- **Infrastructure & Tooling:** [Alchemy](https://alchemy.run) Single Stack monorepo (`alchemy.run.ts`) + **Turborepo** + **Vite+ (`vp`)** (Oxfmt, `@cloudflare/oxlint-config/vite-plus`, Vitest 5, staged hooks) + **pnpm**
- **Cloudflare Native:** **D1** (SQLite + auto-applied migrations), **R2** (media storage), **Cloudflare Images** (edge transforms + local Sharp emulation), and **Cloudflare Email Service** (`send_email` binding)
- **Backend (`apps/api`):** **Effect-TS 4** composable service & router layers + **Drizzle ORM** + **Better Auth** (passwordless 6-digit Email OTP)
- **CMS Studio (`apps/studio`):** **TanStack Start** + **UI SDK** (`@ui-sdk/react`, `@ui-sdk/core`) + **Tailwind CSS v4**
- **Starter Website (`apps/web`):** **TanStack Start** pre-wired to Loom's typed Content Delivery SDK (`@loom/client`)

---

## Repository Layout

```text
loom/
├── alchemy.run.ts               # Single Stack root: D1, R2, Images, Email, API, Studio & Web
├── vite.config.ts               # Vite+ unified config (Cloudflare Oxlint, Oxfmt, Vitest 5, staged)
├── turbo.json                   # Turborepo build & typecheck pipeline
├── apps/
│   ├── api/                     # @loom/api    — Effect-TS CMS backend Worker
│   ├── studio/                  # @loom/studio — TanStack Start Editorial Studio UI
│   └── web/                     # @loom/web    — Starter TanStack Start public website
└── packages/
    ├── schema/                  # @loom/schema — Code-first content model (loom.config.ts)
    ├── db/                      # @loom/db     — Drizzle ORM schema & D1 SQL migrations
    ├── client/                  # @loom/client — Type-safe Content Delivery SDK
    └── ui/                      # @loom/ui     — Loom Design System built on @ui-sdk/react
```

---

## Quick Start

### 1. Fork or Use Template & Install

```bash
pnpm install
cp .env.example .env
```

### 2. Run Everything Locally (Alchemy Dev)

```bash
pnpm dev
```

`alchemy dev` boots the entire Single Stack locally with `workerd`:

- Emulated **Cloudflare D1** (automatically migrated from `packages/db/migrations`)
- Emulated **Cloudflare R2** bucket & **Cloudflare Images** transforms (via Sharp)
- Local **Cloudflare Email** simulator — 6-digit OTP sign-in codes are written to `.alchemy/local/email` and printed directly in your terminal so you can sign in right away.

### 3. Customize Your Content Schema

Edit [`packages/schema/src/loom.config.ts`](./packages/schema/src/loom.config.ts) to define your own collections and globals:

```ts
export const products = defineCollection({
  slug: "products",
  label: "Products",
  singularLabel: "Product",
  titleField: "name",
  slugField: "slug",
  fields: {
    name: f.text({ label: "Name", required: true }),
    slug: f.slug({ label: "Slug", from: "name" }),
    price: f.number({ label: "Price (USD)", required: true }),
    photo: f.media({ label: "Product Photo" }),
  },
});
```

Loom Studio automatically renders forms, validation, and draft/publish workflows for your new collection, and `@loom/client` infers exact return types in `apps/web`.

### 4. Build Your Website in `apps/web`

`apps/web` is a standalone TanStack Start application already connected to `@loom/client`:

```ts
import { createLoomClient } from "@loom/client";

import type { AppLoomConfig } from "@loom/schema";

const loom = createLoomClient<AppLoomConfig>({
  baseUrl: process.env.LOOM_API_URL!,
});

const { entries: posts } = await loom.collection("posts").list();
const about = await loom.collection("pages").bySlug("about");
const settings = await loom.global("site-settings").get();
```

---

## Deploying to Cloudflare

1. Configure your `.env` (or CI secrets):
   - `BETTER_AUTH_SECRET` — 32+ character random secret (`openssl rand -base64 32`)
   - `LOOM_FROM_EMAIL` — verified sender address onboarded in **Cloudflare Dashboard → Compute → Email Service**
   - `LOOM_ADMIN_EMAILS` — comma-separated list of editor emails allowed into Loom Studio
2. Preview the single-stack infrastructure plan:
   ```bash
   pnpm plan
   ```
3. Deploy D1, migrations, R2, Images binding, Email binding, `apps/api`, `apps/studio`, and `apps/web` together:
   ```bash
   pnpm deploy
   ```

> Set `LOOM_REMOTE_STATE=true` (automatic in CI) to store encrypted Alchemy state directly in Cloudflare via `Cloudflare.state()`.

---

## Scripts

| Command            | Description                                                             |
| ------------------ | ----------------------------------------------------------------------- |
| `pnpm dev`         | Run the full Alchemy single stack locally                               |
| `pnpm check`       | Run Vite+ `vp check` (Oxfmt + type-aware Cloudflare Oxlint) + `tsc`     |
| `pnpm fmt`         | Format all files with Vite+ Oxfmt (including import & Tailwind sorting) |
| `pnpm test`        | Run unit tests via Vite+ (`vp test run`)                                |
| `pnpm staged`      | Run Vite+ staged-file checks (`vp check --fix`)                         |
| `pnpm build`       | Build all apps via Turborepo                                            |
| `pnpm typecheck`   | Typecheck every workspace package and root configs                      |
| `pnpm db:generate` | Generate a new Drizzle v1 SQL migration in `packages/db/migrations`     |
| `pnpm plan`        | Preview Cloudflare infrastructure changes                               |
| `pnpm deploy`      | Provision and deploy the full stack to Cloudflare                       |
