---
name: loom-ui-design
description: Build polished UI components and Studio screens using @ui-sdk/react, @loom/ui, Tailwind CSS v4, and Loom's Warm Editorial Linen & Indigo design language.
---

# Loom Design System & UI SDK Guide

## Visual Language (Warm Editorial Linen & Indigo)

- **Surfaces**: Raw linen canvas (`bg-linen-100`, `#f7f4ed`), crisp cotton cards (`bg-white`), soft oatmeal wells (`bg-linen-50` / `bg-linen-200`), thread borders (`border-linen-200` / `border-linen-300`).
- **Ink**: Deep charcoal (`text-ink-950`), warm body (`text-ink-700`), muted stone (`text-ink-500` / `text-ink-400`).
- **Accents**:
  - Primary action / brand: Natural indigo (`indigo-600` `#2b4778`, `indigo-700`, `indigo-100`)
  - Published / positive: Sage (`sage-600`, `sage-100`)
  - Draft / caution: Ochre (`ochre-700`, `ochre-100`)
  - Destructive / error: Terracotta (`terracotta-600`, `terracotta-100`)
- **Typography**: `font-serif` (`Newsreader`) for page & section titles, `font-sans` (`Plus Jakarta Sans`) for controls and labels, `font-mono` (`JetBrains Mono`) for slugs, API keys, endpoints, and OTP slots.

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
