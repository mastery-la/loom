---
name: loom-content-schema
description: Add or modify Loom CMS collections, globals, field builders, and typed client queries in packages/schema and apps/web.
---

# Extending Loom's Content Schema

Loom is **code-first**: `packages/schema/src/loom.config.ts` is the single source of truth for:

1. Runtime validation in `apps/api` (`validateFieldData`)
2. Dynamic editing forms and navigation in `apps/studio`
3. End-to-end TypeScript types in `@loom/client` and `apps/web`

## Adding a Collection

1. Open `packages/schema/src/loom.config.ts`.
2. Define the collection with `defineCollection`:
   ```ts
   export const projects = defineCollection({
     slug: "projects",
     label: "Projects",
     singularLabel: "Project",
     description: "Case studies and portfolio launches.",
     icon: "file-text", // supported: file-text | book-open | users | sliders | compass
     titleField: "title",
     slugField: "slug",
     fields: {
       title: f.text({ label: "Title", required: true }),
       slug: f.slug({ label: "Slug", from: "title", required: true }),
       cover: f.media({ label: "Cover Image" }),
       body: f.richText({ label: "Case Study", required: true }),
     },
   });
   ```
3. Register it in `loomConfig.collections`.
4. Query it in `apps/web` with zero extra type annotations:
   ```ts
   const loom = getLoomClient();
   const { entries } = await loom.collection("projects").list();
   ```

## Adding a New Field Kind

If you add a new `FieldKind`:

1. Add the variant to `FieldKind`, `FieldDefinition` (with typed metadata — avoid untyped `Record<string, unknown>`), builder `f.<kind>()`, and `validateFieldData` in `packages/schema/src/fields.ts`.
2. Render the control in `apps/studio/src/components/field-renderer.tsx` using `@loom/ui` / `@ui-sdk/react` primitives.
3. Run `pnpm check && pnpm build`.
