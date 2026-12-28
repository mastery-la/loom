---
name: loom-ui-design
description: Build polished UI components and Studio screens using @ui-sdk/react, @loom/ui, Tailwind CSS v4, and Loom's Apple-inspired Studio + minimal typographic Web design language.
---

# Loom Design System & UI SDK Guide

## Visual Language

Loom intentionally separates the **Studio** (a precision native-feeling tool) from the **Starter Website** (a bare-bones, content-first typographic blank canvas). Never reintroduce fabric/linen/weaving motifs.

### Studio (`packages/ui` & `apps/studio`) — Apple-Inspired Minimalism

- **Surfaces**: Cool light neutral canvas (`bg-canvas`, `#f5f5f7`), pure white elevated cards (`bg-white` with `border-black/[0.06]`), translucent frosted sidebars/toolbars (`bg-surface-subtle/85 backdrop-blur-2xl`), subtle fills (`bg-fill-subtle`, `bg-black/[0.05]`).
- **Labels**: Primary (`text-label-primary`, `#1d1d1f`), secondary (`text-label-secondary`, `#6e6e73`), tertiary (`text-label-tertiary`, `#86868b`).
- **System Accents**:
  - Primary action / active tint: System Blue (`accent` `#0071e3`, `accent-hover`, `accent-soft`)
  - Published / toggle active: System Green (`system-green`, `system-green-dot` `#34c759`, `system-green-soft`)
  - Draft / unsaved: System Amber (`system-amber`, `system-amber-dot` `#ff9500`, `system-amber-soft`)
  - Destructive / error: System Red (`system-red`, `system-red-solid` `#ff3b30`, `system-red-soft`)
- **Typography**: Native Apple system sans (`font-sans`: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif`) with tight negative tracking on headings (`tracking-[-0.025em]`) and `tabular-nums` for counts/dates/dimensions. Monospace (`font-mono`) for slugs, endpoints, and API keys.

### Starter Website (`apps/web`) — Minimal Typographic Canvas (NYT × Tumblr)

- **Surfaces**: Pure white paper (`bg-paper`, `#ffffff`), pure ink black (`text-ink-900`, `#111111`), quiet neutral grays (`text-ink-700`, `text-ink-600`, `text-ink-500`), crisp `1px` rules (`border-rule`, `#e5e5e5`).
- **Typography**: `Newsreader` serif (`font-serif`) for masthead, headlines, pull quotes, and long-form prose; system sans (`font-sans`) for tiny uppercase tracked datelines and navigation (`text-[11px] uppercase tracking-[0.12em]`).
- **Restraint**: Single-column reading measure (`max-w-[680px]`), zero cards/shadows/colored chrome/placeholder boxes — content takes charge and the template stays ready for a fresh coat of paint.

## UI SDK Rules (`@ui-sdk/react`)

1. Always import from component sub-paths (`@ui-sdk/react/dialog`, `@ui-sdk/react/command`, `@ui-sdk/react/select`, `@ui-sdk/react/tabs`, `@ui-sdk/react/switch`, `@ui-sdk/react/otp-input`, `@ui-sdk/react/toast`).
2. Keep CSS layer order in `packages/ui/src/styles.css`:
   ```css
   @import "@ui-sdk/core/layer.css";
   @import "tailwindcss";
   @import "@ui-sdk/core/web.css" layer(components);
   ```
3. Style UI SDK state attributes (`data-selected`, `data-highlighted`, `data-checked`, `data-pending`, `data-starting-style`, `data-ending-style`) in `packages/ui/src/styles.css` rather than duplicating ad-hoc overrides in route files.
4. Put reusable primitives in `packages/ui/src/components/` and export them from `packages/ui/src/index.ts`.
5. Check `apps/studio/node_modules/@ui-sdk/react/docs/components/<component>.md` for exact parts and props before using a new UI SDK primitive.
