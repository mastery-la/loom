# Visual Verification (`agent-browser`)

When changing UI components, modals, popovers, CSS layers, or page layouts, verify the live rendered result in `agent-browser` before finishing. Static checks (`pnpm check`, `pnpm build`) do not catch CSS layer collisions, off-center overlays, clipped backdrops, or leaked library styles.

## Local Stack Ports (`pnpm dev`)

Alchemy dev serves the three apps locally on:

- **API**: `http://localhost:1337` (or check `lsof -iTCP -sTCP:LISTEN -P -n`)
- **Studio**: `http://localhost:1338`
- **Web**: `http://localhost:1339`

## Authenticating Studio Locally

Studio uses passwordless Better Auth Email OTP. In local dev, Alchemy writes every OTP email to `.alchemy/local/email/text/`:

1. Open Studio and snapshot interactive controls:
   ```bash
   agent-browser open http://localhost:1338
   agent-browser set viewport 1280 800
   agent-browser wait 1200
   agent-browser snapshot -i
   ```
2. Fill an email (e.g. `dev@loom.local`) and click `Send Sign-In Code`.
3. Read the 6-digit OTP from the newest local email file:
   ```bash
   cat "$(ls -t .alchemy/local/email/text/* | head -n 1)"
   ```
4. Fill the 6-digit OTP input (`OTPCodeInput` auto-submits on the 6th digit) and wait for the Studio shell to load.

## What to Inspect

1. **Take screenshots** to your scratch directory (never commit temporary screenshots to the repo) and inspect them visually with `read_file`.
2. **Verify overlay geometry** via `agent-browser eval` whenever touching modals, command palettes, drawers, or popovers:
   ```bash
   agent-browser eval 'JSON.stringify({
     dialog: document.querySelector("[data-slot=\"dialog-content\"]")?.getBoundingClientRect(),
     backdrop: document.querySelector("[data-slot=\"dialog-backdrop\"]")?.getBoundingClientRect(),
     viewport: { w: window.innerWidth, h: window.innerHeight }
   })'
   ```
   Confirm:
   - Backdrop matches `{ x: 0, y: 0, width: innerWidth, height: innerHeight }` with zero gap from parent `space-y-*` margins.
   - Dialog is horizontally & vertically centered (`Math.abs(rect.left - (innerWidth - rect.right)) < 2`).
   - Switch thumbs sit flush inside their tracks, close buttons have no leaked borders, and sidebar links have no leaked underlines.
3. **Check `apps/web`** (`http://localhost:1339`) for clean typography, accurate dates, and zero broken image ratios.
4. **Always close the browser** when done: `agent-browser close`.
