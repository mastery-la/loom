---
name: loom-blood-patterns
description: Idiomatic Blood 0.0.25 language, linter, blood-web SSR/WASM, ActiveRecord, and Cloudflare JSPI patterns and gotchas for Loom and Blood forks.
---

# Blood `0.0.25` Engineering Patterns & Gotchas

Use this skill whenever writing or modifying `.blood` files, adding WASM exports/imports, or debugging `blood check`, `blood lint`, `blood test`, or `wasm32-unknown-unknown` builds.

## Toolchain & Fresh Checkout Setup

```bash
# Install exact pinned Blood toolchain matching workspace.blood
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.25

# macOS Homebrew LLVM env vars (Linux uses clang + wasm-ld)
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_CC="/opt/homebrew/opt/llvm/bin/clang"
export BLOOD_WASM_LD="/opt/homebrew/bin/wasm-ld"

# Populate provenance receipts from package.lock before first check/build
blood pkg fetch
```

## Workspace & Package Architecture

- Every `package.blood` must declare explicit `caps: [...]` ceilings. Keep pure protocol/UI packages (`loom_wire`, `loom_ui`, `loom_studio`) at `caps: []`.
- Never use `unsafe`. Never use `std.crypto`, `pkg/crypto`, or `pkg/jwt` in production auth paths (route production crypto through an open `service` backed by Cloudflare WebCrypto).
- Keep `pkg/` crates extractable: depend only on open `service` traits (`sql.Db`, `loom_auth.Crypto`, `loom_auth.EmailSender`, `loom_auth.WallClock`, `loom_cms.MediaStore`) and never add `pub fn main()` or `extern service CfHost` inside `pkg/`.
- Test database, auth, and CMS packages natively via `blood test` using `sql.sqlite.Memory` + deterministic service fakes.

## `blood lint` Conventions (Zero-Findings Standard)

`blood lint` enforces strict anti-slop rules across the workspace:

- **No abbreviated config parameter names**: Never name a parameter `cfg` (`banned_knob_name`)—use `config`.
- **Group consecutive `str` parameters**: Avoid functions taking 3+ adjacent `str` params; pass a small named struct instead (e.g. `RevisionInput`, `FieldSpec`).
- **Derive `Copy` on tiny value structs**: Add `@derive(Copy)` to small stack-only cursors/handles (e.g. `Reader`, `InFlight`).
- **Avoid catch-all `_` error handlers**: Match specific error variants (`sql.Error { .. }`, `std.sys.IoError { .. }`, `AuthError { .. }`) instead of wildcard catch-alls.
- **Avoid needless `.clone()`**: Pass borrowed `str` slices when ownership is not required.

## Standard Library & Arithmetic Specifics (`0.0.25`)

- **Float bit conversions**: Use `std.f64.to_bits(x)` and `std.f64.from_bits(bits)` (not `std.bits.*`).
- **Intentional wrapping overflow** (hashes, checksums): Annotate the function or block with `@overflow(wrap)` so checked arithmetic does not trap.

## `blood-web` Patterns (Tier 0 SSR + Tier 2 WASM)

- **Tier 0 static HTML**: Build a `web.View<()>` and render with `web.View.render_html(view, .Static)` — emits zero `<script>` tags and zero WASM.
- **View helper signatures**:
  - Links: `v.a(href) { ... }`
  - Images: `v.img(src, alt) { ... }`
  - Time element: `v.time_el { ... }`
  - Form properties: `v.disabled(bool)`, `v.value_prop(val)`
- **Generic `<Msg>` components**: When writing reusable `loom_ui` helpers generic over `<Msg>` where closures would capture local borrowed strings, emit tags with `v.open("div")` ... `v.close()` instead.
- **Key conditional sibling elements**: Whenever a conditional element appears/disappears next to styled siblings (e.g. `Revisions` button beside `Save`), wrap each sibling in a keyed `v.span { v => v.key("...") }` so `blood-dom` never patches classes onto the wrong DOM node.
- **`blood-dom.min.js` hook contract**: Browser hooks (like `assets/loom-upload.js`) MUST export default `{ mounted(el, ctx) { ctx.push(ev, data) }, destroyed(el) {} }`.
- **Freestanding WASM exports**: Studio (`studio.wasm`) exports `bw_open`, `bw_mount`, `bw_resume`, `bw_event`, `bw_notify`, `bw_flush`, `bw_close`, and `bw_root` (`--target wasm32-unknown-unknown --emit cdylib --release --opt z`).

## Cloudflare JSPI Host Imports (`apps/worker/host.blood`)

- Declare JS host imports inside `extern service CfHost { fn ... = "cf_..." }`.
- For async host operations returning variable-length bytes (D1 rows, R2 objects), use a 2-step handshake:
  1. Async `WebAssembly.Suspending` import encodes response into per-slot host buffer and returns `byteLength` (or negative error code).
  2. Synchronous `cf_*_take(mut out: [u8]) -> i32` copies bytes into a Blood-allocated `Vec<u8>`.
- Keep every `WebAssembly.Instance` isolated inside `host/worker.mjs`'s bounded pool (`MAX_POOL = 4`) and poison-discard on traps.
