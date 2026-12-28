# Loom Glossary

Shared domain and architectural vocabulary for Loom. Use these terms consistently in code, issues, PRs, and agent prompts.

| Term | Meaning |
| --- | --- |
| **ActiveRecord Table** | A strongly typed SQLite/D1 table generated 1:1 from a Blood `@derive(sql.Table)` struct in `pkg/loom_schema/models.blood`. Loom never collapses distinct content types into a generic JSON blob table. |
| **Collection** | A multi-record content or CRM type backed by its own ActiveRecord table (e.g. `pages`, `posts`, `authors`; future CRM types like `contacts`, `companies`, `deals`). |
| **Singleton Global** | A single-row configuration table (`id = 1`) backed by its own `@derive(sql.Table)` struct (e.g. `site_settings`, `navigation`). |
| **Schema Manifest** | The runtime metadata (`loom_wire.SchemaManifest`) emitted by `pkg/loom_schema` describing every collection, global, and field spec. Drives Studio navigation, dynamic forms, validation, and future agent MCP tools. |
| **Revision** | An immutable JSON snapshot of a collection entry stored in the cross-model `revisions` table (`pkg/loom_orm`) on every save/publish, enabling audit trails and one-click restore. |
| **Tier 0 Web** | Public pages rendered server-side in Blood (`apps/web` via `web.View.render_html(..., .Static)`) that ship **0 B JavaScript and 0 B WASM** to the browser. |
| **Tier 2 Studio Island** | The interactive editorial Admin Studio (`apps/studio`) compiled to a freestanding zero-import `studio.wasm` (`web.IslandHost`) hydrated by `assets/blood-dom.min.js`. |
| **LOOM v1 Binary RPC** | The shared pure-Blood binary protocol (`pkg/loom_wire`, `caps: []`) framing `StudioReq` / `StudioRes` over `POST /api/rpc` with same-origin cookie session + CSRF enforcement. |
| **Bounded JSPI Pool** | The concurrency-safe pool (`MAX_POOL = 4`) of `worker.wasm` instances in `host/worker.mjs` bridging async Cloudflare bindings via `WebAssembly.Suspending` / `WebAssembly.promising` and discarding poisoned instances on traps. |
| **GoodAuth** | Loom's standalone, extractable Blood authentication package (`pkg/loom_auth`) parameterized over open `Crypto`, `EmailSender`, and `WallClock` services (backed by audited Cloudflare WebCrypto in production, deterministic fakes in `blood test`). |
| **Extractable Package** | Any library under `pkg/` with explicit `caps`, no `pub fn main()`, and no concrete Cloudflare host imports—consumable independently from other Blood workspaces via Git. |
| **Edge Response Cache** | Optional Cloudflare Edge Cache API (`caches.default`) + `ETag` layer keyed by D1 content version for hot public routes. Loom intentionally favors fast dynamic Tier 0 SSR over build-time static pre-rendering so CMS and agent writes are immediately live. |
| **Agent Surface** | Machine-native CMS/CRM interfaces (MCP server, typed schema-driven tools, draft/proposal safety rails, `/llms.txt`, `/.well-known/loom-agent.json`) allowing AI agents to operate Loom safely alongside humans. |
