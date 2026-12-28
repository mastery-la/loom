# Visual Verification (`agent-browser`)

When changing UI components, modals, popovers, CSS, or page layouts, verify the live rendered result in `agent-browser` before finishing. Static checks (`blood check`, `blood lint`, `blood test`, `pnpm build`) do not catch CSS collisions, off-center overlays, clipped backdrops, or runtime WASM traps.

## Local Single-Worker Origin (`pnpm dev`)

Build artifacts (`pnpm build`) and start Alchemy dev (`pnpm dev`). The single Blood Cloudflare Worker serves every route on one local origin:

- **Public Website (Tier 0, `0 B` JS)**: `http://localhost:1337/`
- **Loom Studio (Tier 2 WASM SPA)**: `http://localhost:1337/studio`
- **Public Content API**: `http://localhost:1337/api/content/posts`
- **Health Check**: `http://localhost:1337/api/health`

## Authenticating Studio Locally

Studio uses passwordless `loom_auth` Email OTP. In local development (`LOOM_ENV=development`), requesting a code surfaces the 6-digit dev OTP directly in the sign-in banner (`.lm-dev-banner`) and logs it to the `pnpm dev` terminal:

1. Open Studio and snapshot interactive controls:
   ```bash
   agent-browser open http://localhost:1337/studio
   agent-browser set viewport 1280 800
   agent-browser wait 1200
   agent-browser snapshot -i
   ```
2. Fill an email (e.g. `dev@loom.local`) and click `Send Sign-In Code`.
3. Read the 6-digit OTP from `.lm-dev-banner`, enter it into the code input, and submit to load the Studio shell.

## What to Inspect

1. **Take screenshots** to your scratch directory (never commit temporary screenshots to the repo) and inspect them visually with `read_file`.
2. **Verify overlay geometry** via `agent-browser eval` whenever touching modals, Spotlight (`⌘K`), or dialogs:
   ```bash
   agent-browser eval 'JSON.stringify({
     modal: document.querySelector(".lm-modal")?.getBoundingClientRect(),
     scrim: document.querySelector(".lm-modal-scrim")?.getBoundingClientRect(),
     viewport: { w: window.innerWidth, h: window.innerHeight }
   })'
   ```
   Confirm:
   - Scrim matches `{ x: 0, y: 0, width: innerWidth, height: innerHeight }`.
   - Modal is horizontally centered (`Math.abs(rect.left - (innerWidth - rect.right)) < 2`).
   - Action buttons retain consistent styling when conditional controls (e.g. `Revisions`) appear/disappear (keyed wrappers).
   - Zero console errors and zero WASM traps (`agent-browser console` / `agent-browser errors`).
3. **Check Tier 0 public website** (`http://localhost:1337/`):
   - Confirm `document.querySelectorAll("script").length === 0`.
   - Verify crisp `Newsreader` serif typography, accurate dates, and clean image ratios.
4. **Always close the browser** when done: `agent-browser close`.
