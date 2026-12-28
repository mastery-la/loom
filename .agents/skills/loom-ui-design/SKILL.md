---
name: loom-ui-design
description: Build polished UI components and Studio screens in Blood using pkg/loom_ui (blood-web), assets/studio.css, and assets/web.css with Loom's Apple-inspired Studio + minimal typographic Web design language.
---

# Loom Design System & `blood-web` UI Guide

Read alongside `.agents/skills/apple-design/SKILL.md`, `.agents/skills/emil-design-eng/SKILL.md`, `.agents/skills/web-design-guidelines/SKILL.md`, and `.agents/skills/frontend-design/SKILL.md`.

## Visual Language

Loom intentionally separates the **Studio** (a precision Apple-feeling tool compiled to `studio.wasm`) from the **Starter Website** (a bare-bones, content-first Tier 0 typographic canvas with `0 B` JS). Never reintroduce fabric/linen/weaving motifs.

### Studio (`pkg/loom_ui`, `apps/studio`, `assets/studio.css`) — Apple-Inspired Minimalism

- **Surfaces**: Cool light neutral canvas (`#f5f5f7`), pure white elevated cards (`#ffffff` with `1px solid rgba(0, 0, 0, 0.08)`), frosted glass sidebar/modals (`backdrop-filter: saturate(180%) blur(24px)`).
- **Labels**: Primary (`#1d1d1f`), secondary (`#6e6e73`), tertiary (`#86868b`).
- **System Accents**:
  - Primary action / active tint: System Blue (`#0071e3`)
  - Published / toggle active: System Green (`#34c759`)
  - Draft / unsaved: System Amber (`#ff9500`)
  - Destructive / error: System Red (`#ff3b30`)
- **Typography**: Native Apple system sans (`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif`) with `font-optical-sizing: auto`, tight negative tracking on headings, `text-wrap: balance`, and `font-variant-numeric: tabular-nums` for counts/dates/dimensions. Monospace for slugs, endpoints, and API keys.

### Starter Website (`apps/web`, `assets/web.css`) — Minimal Typographic Canvas (NYT × Tumblr)

- **Tier 0 zero-JS constraint**: `apps/web` renders static HTML via `web.View.render_html(..., .Static)` and `pkg/md` — zero `<script>` tags, zero WASM.
- **Surfaces**: Pure white paper (`#ffffff`), crisp ink black (`#111111`), quiet neutral grays, thin `1px` hairlines (`#e5e5e5`).
- **Typography**: `Newsreader` serif with `font-optical-sizing: auto` for masthead, headlines, pull quotes, and long-form prose; system sans for quiet sentence-case datelines and navigation. Single-column reading measure (`680px`), zero decorative chrome.

## Motion, Interaction & `blood-web` Defaults

1. **Compositor transitions only**: Name explicit properties (`transform`, `opacity`, `background-color`, `border-color`) — never use `transition: all`. Use `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
2. **Instant keyboard surfaces**: `⌘K` Spotlight (`data-instant=""`) opens and closes with `0ms` (`transition: none`).
3. **Tactile press & pointer-gated hover**: Buttons respond on `:active` with `transform: scale(0.97)`. Gate hover transforms behind `@media (hover: hover) and (pointer: fine)`.
4. **Reduced motion & transparency**: Keep `@media (prefers-reduced-motion: reduce)` and `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)` rules in `assets/studio.css`.
5. **Keyed conditional siblings in `blood-web`**: When a conditional button or toolbar item appears/disappears next to styled buttons (e.g. `Revisions` next to `Save` / `Save & Publish`), wrap each action in a keyed `v.span { v => v.key("...") }` so `blood-dom` never reuses DOM nodes with stale classes.
6. **Accessible controls**: Use `<button type="button">` for interactive cards/actions, include an explicit `.lm-modal-close` (`×`) button on modals, and follow `blood-dom`'s hook contract (`export default { mounted(el, ctx) {}, destroyed(el) {} }`).
7. **Verify live with `agent-browser`**: After changing UI primitives, modals, or CSS, inspect screenshots and `.lm-modal` / `.lm-modal-scrim` bounding rects against `pnpm dev`. See `docs/agents/visual-verification.md`.
