---
name: loom-ui-design
description: Build polished UI components and Studio screens using @ui-sdk/react, @loom/ui, Tailwind CSS v4, and Loom's Apple-inspired Studio + minimal typographic Web design language.
---

# Loom Design System & UI SDK Guide

Read alongside `.agents/skills/apple-design/SKILL.md`, `.agents/skills/emil-design-eng/SKILL.md`, `.agents/skills/web-design-guidelines/SKILL.md`, and `.agents/skills/frontend-design/SKILL.md`.

## Visual Language

Loom intentionally separates the **Studio** (a precision Apple-feeling tool) from the **Starter Website** (a bare-bones, content-first typographic blank canvas). Never reintroduce fabric/linen/weaving motifs.

### Studio (`packages/ui` & `apps/studio`) — Apple-Inspired Minimalism

- **Surfaces**: Cool light neutral canvas (`bg-canvas`, `#f5f5f7`), pure white elevated cards (`bg-white` with `border-black/[0.06]`), frosted sidebars/toolbars (`.loom-glass-sidebar`, `.loom-glass-bar` with `blur(24–28px) saturate(180%)`), subtle fills (`bg-fill-subtle`, `bg-black/[0.05]`).
- **Labels**: Primary (`text-label-primary`, `#1d1d1f`), secondary (`text-label-secondary`, `#6e6e73`), tertiary (`text-label-tertiary`, `#86868b`).
- **System Accents**:
  - Primary action / active tint: System Blue (`accent` `#0071e3`, `accent-hover`, `accent-soft`)
  - Published / toggle active: System Green (`system-green`, `system-green-dot` `#34c759`, `system-green-soft`)
  - Draft / unsaved: System Amber (`system-amber`, `system-amber-dot` `#ff9500`, `system-amber-soft`)
  - Destructive / error: System Red (`system-red`, `system-red-solid` `#ff3b30`, `system-red-soft`)
- **Typography**: Native Apple system sans (`font-sans`: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif`) with `font-optical-sizing: auto`, tight negative tracking on headings (`tracking-[-0.025em]`), `text-balance` on titles, and `tabular-nums` for counts/dates/dimensions. Monospace (`font-mono`) for slugs, endpoints, and API keys.

### Starter Website (`apps/web`) — Minimal Typographic Canvas (NYT × Tumblr)

- **Surfaces**: Pure white paper (`bg-paper`, `#ffffff`), pure ink black (`text-ink-900`, `#111111`), quiet neutral grays (`text-ink-700`, `text-ink-600`, `text-ink-500`), crisp `1px` rules (`border-rule`, `#e5e5e5`).
- **Typography**: `Newsreader` serif (`font-serif`) with `font-optical-sizing: auto` for masthead, headlines, pull quotes, and long-form prose; system sans (`font-sans`) for quiet sentence-case datelines and navigation. Avoid generic `UPPERCASE · MIDDLE · DOT` kickers.
- **Restraint**: Single-column reading measure (`max-w-[680px]`), zero cards/shadows/colored chrome/placeholder boxes — content takes charge and the template stays ready for a fresh coat of paint.
- **Dates & Images**: Format `YYYY-MM-DD` dates with `timeZone: "UTC"` so dates never shift backward in western timezones; always pass explicit `width`/`height` + `fetchPriority="high"` (lead/hero) or `loading="lazy"` (below-fold) on `<img>`.

## Motion, Interaction & Accessibility Defaults

1. **Motion tokens**: Use `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`), `--ease-in-out` (`cubic-bezier(0.77, 0, 0.175, 1)`), and `--ease-drawer` (`cubic-bezier(0.32, 0.72, 0, 1)`). Never invent ad-hoc cubic-beziers or use `transition-all` — always name exact properties.
2. **Instant keyboard surfaces**: High-frequency (100+/day) keyboard triggers like `⌘K` Spotlight use `data-instant=""` on backdrop + content (`transition: none`).
3. **Tactile press & pointer-gated hover**: All button variants respond on `:active` with `scale-[0.97]` (`150ms var(--ease-out)`). Gate hover transforms (`.loom-media-thumb`) behind `@media (hover: hover) and (pointer: fine)`.
4. **Reduced motion & transparency**: Ship `@media (prefers-reduced-motion: reduce)` (opacity-only transitions, static skeletons) and `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)` (solid backgrounds, `backdrop-filter: none`) alongside every animated or frosted component.
5. **Semantics & State**:
   - Use `buttonVariants()` on TanStack `<Link>` — never nest `<Button>` inside `<Link>`.
   - Use `<button type="button">` for interactive cards — never `<Card onClick>` / `<div onClick>`.
   - Sync list filters and searches to URL query params (`validateSearch` with optional params so default URLs stay clean).
   - Guard dirty editors with `beforeunload` and disable submit buttons during async mutations to prevent duplicate writes.

## UI SDK Rules & CSS Layer Gotchas (`@ui-sdk/react` + `@ui-sdk/core`)

1. Always import from component sub-paths (`@ui-sdk/react/dialog`, `@ui-sdk/react/command`, `@ui-sdk/react/select`, `@ui-sdk/react/tabs`, `@ui-sdk/react/switch`, `@ui-sdk/react/otp-input`, `@ui-sdk/react/toast`).
2. Keep CSS layer order in `packages/ui/src/styles.css`:
   ```css
   @import "@ui-sdk/core/layer.css";
   @import "tailwindcss";
   @import "@ui-sdk/core/web.css" layer(components);
   ```
3. **Critical `@ui-sdk/core/dist/web.css` collisions to avoid:**
   - **Dialog centering**: UI SDK centers `[data-slot="dialog-content"]` using `inset: 0; margin: auto; height: fit-content;`. **Never** add `top: 50%; left: 50%; translate: -50% -50%` on top of it (shifts modals off-center). Keep `inset: 0; margin: auto` (and `inset: 0; width: 100%; height: 100%; margin: 0` on backdrops) unlayered so parent Tailwind `space-y-*` margins never clip in-place `popover="manual"` overlays.
   - **Dialog utility overrides**: Put visual defaults (`width`, `padding`, `border`, `background`, `gap`) inside `@layer components` so Tailwind utilities like `p-0` or `w-[min(94vw,44rem)]` on `<DialogContent className="...">` actually win.
   - **Never animate `filter: blur()` on elements with `backdrop-filter`** — use compositor-only `opacity` + `transform`.
   - **Switch thumb**: UI SDK sets `[data-slot="switch-thumb"][data-checked] { margin-inline-start: auto; }`. Always reset `margin-inline-start: 0` when positioning via `transform: translateX(...)` or the thumb overhangs the track.
   - **Command palette**: Clear UI SDK's default `22rem` width & border on `<Command className="w-full rounded-none border-0 bg-transparent">`, add `empty:hidden` on `<CommandEmpty>` (it stays mounted while empty), and pass `border-0` on custom `<DialogTrigger>` / `<DialogClose>` buttons.
   - **Global `<a>` underline**: `@ui-sdk/core/web.css` sets `a { text-decoration: underline }` in `@layer components`; keep the `a { color: inherit; text-decoration: none; }` reset after the import in `packages/ui/src/styles.css`.
4. **Verify live with `agent-browser`**: After changing UI primitives, modals, popovers, or CSS layers, inspect rendered screenshots and computed bounding rects in `agent-browser`. See `docs/agents/visual-verification.md`.
