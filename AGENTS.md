# Loom — Agent & Engineering Guide

Loom is a self-hosted **Cloudflare CMS** monorepo template designed to be forked and shipped alongside a website in the same repository.

## Monorepo Map

| Path              | Package        | Responsibility                                                                                                        |
| ----------------- | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `alchemy.run.ts`  | root           | Single Stack Alchemy v2 infrastructure (D1, R2, Images, Email, Workers, TanStack Start apps)                          |
| `vite.config.ts`  | root           | **Vite+ (`vp`)** unified config: `@cloudflare/oxlint-config/vite-plus`, Oxfmt, Vitest 5 (`test`), and `staged` checks |
| `packages/schema` | `@loom/schema` | Code-first content model DSL (`fields.ts`, `define.ts`) and active schema (`loom.config.ts`)                          |
| `packages/db`     | `@loom/db`     | Drizzle ORM v1 SQLite/D1 schema (`schema.ts`) and v1 folder migrations (`migrations/`)                                |
| `packages/client` | `@loom/client` | Typed Content Delivery SDK for `apps/web` and external frontends                                                      |
| `packages/ui`     | `@loom/ui`     | Loom Design System built on `@ui-sdk/react`, `@ui-sdk/core`, and Tailwind CSS v4                                      |
| `apps/api`        | `@loom/api`    | Effect-TS 4 CMS backend Worker (D1, R2, Images, Cloudflare Email, Better Auth OTP)                                    |
| `apps/studio`     | `@loom/studio` | TanStack Start editorial admin UI                                                                                     |
| `apps/web`        | `@loom/web`    | Starter TanStack Start public website pre-wired to `@loom/client`                                                     |

## Anti-Slop Rules (Strictly Enforced)

1. **Zero unsafe TypeScript escape hatches.**
   - Never use `any`, `@ts-ignore`, non-null assertions (`!`), or unsafe `as` casts.
   - Narrow with type guards, Effect `Predicate`, or Effect `Schema` decoders.
   - All rules from `@cloudflare/oxlint-config/vite-plus` (type-aware via Vite+'s bundled `tsrs`) are errors.
   - Configure linting, formatting, testing, and staged checks in root `vite.config.ts` (`defineConfig` from `vite-plus`) — never add duplicate `.oxfmtrc.json`, `oxlint.config.ts`, `vitest.config.*`, or `.eslintrc.*` files.
   - Import test APIs (`describe`, `it`, `expect`, `vi`) from `vite-plus/test`, never `vitest` directly.
2. **Effect-TS 4 idioms in `apps/api`.**
   - Always check `node_modules/effect/AGENTS.md` before inventing Effect APIs.
   - Define services with `class Foo extends Context.Service<Foo, Shape>()("loom/api/...")` — never Effect v3 `Context.Tag`.
   - Define reusable methods with `Effect.fn("Service.method")`.
   - Define domain failures with `Schema.TaggedError<Self>()("Tag", { ... })` in `apps/api/src/errors.ts`.
   - Compose new capabilities as independent `Layer` bricks merged in `apps/api/src/layers.ts`.
   - Never perform request-time I/O during module-level Layer construction (`HttpRouter.toWebHandler` runs once at module scope).
3. **Drizzle ORM v1 + Cloudflare D1.**
   - Use `drizzle-orm@1.0.0-rc.6` (`drizzle(d1)`) and `drizzle-kit@1.0.0-rc.6`.
   - Always generate migrations with `pnpm db:generate` (v1 folder-per-migration layout). Never commit Drizzle v0 `meta/_journal.json` layouts — Alchemy v2 rejects them.
4. **UI SDK, Apple Design & Motion Craft.**
   - Always import `@ui-sdk/react` from component sub-paths (`@ui-sdk/react/dialog`, `@ui-sdk/react/select`, `@ui-sdk/react/otp-input`, etc.) — there is no root export.
   - Reference `apps/studio/node_modules/@ui-sdk/react/docs/llms.txt` and `node_modules/.pnpm/@ui-sdk+core*/.../dist/web.css` before styling any UI SDK primitive so custom CSS never fights UI SDK's `@layer components` defaults (`inset: 0; margin: auto` on dialogs, `margin-inline-start: auto` on checked switch thumbs, `text-decoration: underline` on `a`, `border` on `dialog-close`/`dialog-trigger`, `width: 22rem` on `command`).
   - Never hand-roll accessible modals, popups, dropdowns, tabs, switches, OTP inputs, or toasts with raw `<div>`s. Wrap UI SDK primitives in `packages/ui` and reuse them in `apps/studio`.
   - Never nest `<button>` inside `<a>` (use `buttonVariants()` on `<Link>`), never use clickable `<div>`s for interactive cards (use `<button type="button">`), and never use `transition-all` (name explicit compositor properties and use `--ease-out` / `--ease-in-out` / `--ease-drawer`).
   - Ship `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`, and pointer-gated hovers (`@media (hover: hover) and (pointer: fine)`) with every animated or translucent component. Keyboard-triggered 100+/day surfaces (`⌘K` Spotlight) open with `data-instant=""` (0ms latency).
   - Maintain Loom's two-layer visual language:
     - **Studio (`packages/ui`, `apps/studio`)**: Apple-inspired precision minimalism — neutral canvas (`bg-canvas`, `#f5f5f7`), pure white cards with `border-black/[0.06]`, Apple system labels (`label-primary`, `label-secondary`, `label-tertiary`), system blue (`accent`, `#0071e3`), semantic status (`system-green`, `system-amber`, `system-red`), native SF Pro / Inter system sans (`font-sans`), and translucent frosted-glass sidebars/dialogs. No textile/fabric motif.
     - **Starter Website (`apps/web`)**: Ultra-minimal NYT × Tumblr typographic canvas — pure white paper (`bg-paper`), crisp black ink (`text-ink-900`), `Newsreader` serif for masthead/headlines/prose, thin `1px` hairlines, zero decorative cards or loud chrome, ready for a fresh coat of paint.
5. **Alchemy v2 Single Stack + Vite 8 + TanStack Start.**
   - Keep all Cloudflare resources in root `alchemy.run.ts` and anchor every path with `path.resolve(import.meta.dirname, ...)`.
   - Never add `wrangler.jsonc` or `wrangler.toml` to Vite apps (`@cloudflare/vite-plugin@2` errors if legacy Wrangler files exist without `cloudflare.config.ts`).
   - When a Vite app imports a sibling workspace package, ensure its path glob is listed in `memo.include` in `alchemy.run.ts`.
6. **Code-first Schema Single Source of Truth.**
   - Content collections and globals live in `packages/schema/src/loom.config.ts`. Never hardcode collection names in Studio routes when `loomConfig` can drive them dynamically.

7. **Single Agent Doc Source of Truth.**
   - Always edit `AGENTS.md` — never put instructions in `CLAUDE.md` (`CLAUDE.md` stays a 1-line `@AGENTS.md` link).

## Repo-Local Skills

Read the relevant skill under `.agents/skills/` before extending Loom:

- `.agents/skills/loom-content-schema/SKILL.md` — Adding collections, globals, and fields
- `.agents/skills/loom-effect-service/SKILL.md` — Adding Effect-TS services and HTTP route modules
- `.agents/skills/loom-ui-design/SKILL.md` — Building Loom UI components on `@ui-sdk/react` and UI SDK CSS gotchas
- `.agents/skills/loom-cloudflare-stack/SKILL.md` — Extending `alchemy.run.ts` and D1 migrations
- `.agents/skills/apple-design/SKILL.md` — Apple HIG motion, materials, typography, and interaction principles (Studio)
- `.agents/skills/emil-design-eng/SKILL.md` — Motion gating, curves, durations, reduced motion, and micro-interactions (Studio)
- `.agents/skills/web-design-guidelines/SKILL.md` — Accessibility, forms, images, touch, and web UI compliance
- `.agents/skills/frontend-design/SKILL.md` — Editorial craft, restraint, and avoiding AI-default chrome (Web + Studio)

## Required Verification Gate

Before finishing any task, run and ensure all checks pass with zero errors:

```bash
pnpm fmt     # vp fmt (Oxfmt with import & Tailwind sorting)
pnpm check   # vp check (Oxfmt + type-aware Cloudflare Oxlint) + workspace & root tsc
pnpm test    # vp test run (Vitest 5 via vite-plus)
pnpm build   # builds apps/studio and apps/web via Turborepo + Vite 8 + Cloudflare plugin
```

For UI, layout, modal, or CSS changes, also run a live visual check with `agent-browser` (screenshots + bounding-box checks against `pnpm dev`) before finishing. See `docs/agents/visual-verification.md`.

## Agent skills

### Issue tracker

GitHub Issues in `mastery-la/loom` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root, created lazily). See `docs/agents/domain.md`.

### Visual verification

Live browser screenshots and layout checks with `agent-browser` against local `pnpm dev`. See `docs/agents/visual-verification.md`.
