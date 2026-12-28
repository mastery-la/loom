---
name: loom-content-schema
description: Add or modify Loom CMS per-type ActiveRecord collections, globals, schema manifests, and Tier 0 web routes in pkg/loom_schema, pkg/loom_cms, and apps/web.
---

# Extending Loom's Per-Type ActiveRecord Content Schema

Loom is **code-first** in Blood: every collection and singleton global has its own typed SQLite/D1 table defined with `@derive(sql.Table)` in `pkg/loom_schema/models.blood` — never a shared generic JSON blob table.

## Adding a Collection

1. **Define the `@derive(sql.Table)` model** in `pkg/loom_schema/models.blood` (e.g. `Project` mapped to table `"projects"` with typed columns, `status`, `created_at`, `updated_at`, `published_at`).
2. **Add DDL + ActiveRecord helpers** in `pkg/loom_schema/active_record.blood`:
   - Include its `CREATE TABLE IF NOT EXISTS ...` statement in `schema_sql()`.
   - Register its `CollectionSpec` + `FieldSpec` entries in `manifest()` so `apps/studio` automatically generates sidebar navigation, list views, and dynamic edit forms with zero Studio UI hardcoding.
   - Implement `list`, `get`, `upsert`, and `delete` queries on `sql.Db`.
3. **Wire CMS dispatch** in `pkg/loom_cms/content.blood` so `list_entries`, `get_entry`, `save_entry`, `delete_entry`, and revision restore (`loom_orm.revisions`) handle the new collection slug.
4. **Add public routes (optional)** in `apps/web/web.blood` and `apps/worker/router.blood` for Tier 0 zero-JS SSR rendering.
5. **Regenerate migrations & verify**:
   ```bash
   pnpm migrate
   blood check && blood lint && blood test
   pnpm build
   ```

## Adding a Singleton Global

1. Define a `@derive(sql.Table)` struct with `id: i64` (`1` singleton row) in `pkg/loom_schema/models.blood`.
2. Add its DDL to `schema_sql()` and its `GlobalSpec` to `manifest()` in `pkg/loom_schema/active_record.blood`.
3. Wire `get_global` / `save_global` in `pkg/loom_cms/content.blood` and add unit tests in `pkg/loom_schema/schema_tests.blood` and `pkg/loom_cms/cms_tests.blood` against `sql.sqlite.Memory`.
