import { apiKeys, entries, entryRevisions, globals, media } from "@loom/db";
import {
  getCollectionDefinition,
  getGlobalDefinition,
  listCollectionDefinitions,
  slugify,
  validateFieldData,
} from "@loom/schema";
import { and, count, desc, eq, like, or } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";

import { ConflictError, NotFoundError, ValidationError } from "../errors.ts";
import { Database } from "./database.ts";

import type { LoomEnv } from "../env.ts";
import type { DatabaseError } from "../errors.ts";
import type {
  CollectionEntry,
  EntryData,
  EntryRevision,
  EntryStatus,
  GlobalRecord,
} from "@loom/schema";

function mapEntryRow(row: typeof entries.$inferSelect): CollectionEntry {
  return {
    id: row.id,
    collection: row.collection,
    slug: row.slug,
    title: row.title,
    status: row.status,
    data: row.data,
    publishedAt: row.publishedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface WorkspaceStats {
  readonly totalEntries: number;
  readonly publishedEntries: number;
  readonly draftEntries: number;
  readonly mediaCount: number;
  readonly apiKeyCount: number;
  readonly collections: ReadonlyArray<{
    readonly slug: string;
    readonly label: string;
    readonly total: number;
    readonly published: number;
    readonly drafts: number;
  }>;
  readonly recentEntries: ReadonlyArray<CollectionEntry>;
}

export class ContentService extends Context.Service<
  ContentService,
  {
    readonly listEntries: (input: {
      readonly collection: string;
      readonly status?: EntryStatus;
      readonly search?: string;
      readonly limit?: number;
      readonly offset?: number;
    }) => Effect.Effect<
      { readonly entries: Array<CollectionEntry>; readonly total: number },
      NotFoundError | DatabaseError,
      LoomEnv
    >;
    readonly getEntry: (
      id: string,
    ) => Effect.Effect<CollectionEntry, NotFoundError | DatabaseError, LoomEnv>;
    readonly getEntryBySlug: (input: {
      readonly collection: string;
      readonly slug: string;
      readonly includeDrafts?: boolean;
    }) => Effect.Effect<CollectionEntry, NotFoundError | DatabaseError, LoomEnv>;
    readonly createEntry: (input: {
      readonly collection: string;
      readonly title?: string;
      readonly slug?: string;
      readonly status?: EntryStatus;
      readonly data: object;
      readonly actorId?: string | null;
    }) => Effect.Effect<
      CollectionEntry,
      NotFoundError | ValidationError | ConflictError | DatabaseError,
      LoomEnv
    >;
    readonly updateEntry: (
      id: string,
      input: {
        readonly title?: string;
        readonly slug?: string;
        readonly status?: EntryStatus;
        readonly data?: object;
        readonly actorId?: string | null;
      },
    ) => Effect.Effect<
      CollectionEntry,
      NotFoundError | ValidationError | ConflictError | DatabaseError,
      LoomEnv
    >;
    readonly deleteEntry: (
      id: string,
    ) => Effect.Effect<void, NotFoundError | DatabaseError, LoomEnv>;
    readonly listRevisions: (
      entryId: string,
    ) => Effect.Effect<Array<EntryRevision>, NotFoundError | DatabaseError, LoomEnv>;
    readonly restoreRevision: (
      entryId: string,
      revisionId: string,
      actorId?: string | null,
    ) => Effect.Effect<CollectionEntry, NotFoundError | DatabaseError, LoomEnv>;
    readonly getGlobal: (
      slug: string,
    ) => Effect.Effect<GlobalRecord, NotFoundError | DatabaseError, LoomEnv>;
    readonly upsertGlobal: (
      slug: string,
      data: object,
      actorId?: string | null,
    ) => Effect.Effect<GlobalRecord, NotFoundError | ValidationError | DatabaseError, LoomEnv>;
    readonly getStats: () => Effect.Effect<WorkspaceStats, DatabaseError, LoomEnv>;
  }
>()("loom/api/services/ContentService") {
  static readonly layer = Layer.effect(
    ContentService,
    Effect.gen(function* () {
      const database = yield* Database;

      const listEntries = Effect.fn("ContentService.listEntries")(function* (input: {
        readonly collection: string;
        readonly status?: EntryStatus;
        readonly search?: string;
        readonly limit?: number;
        readonly offset?: number;
      }) {
        const def = getCollectionDefinition(input.collection);
        if (!def) {
          return yield* new NotFoundError({
            resource: "collection",
            id: input.collection,
            message: `Collection "${input.collection}" is not defined in loom.config.ts`,
          });
        }

        const conditions = [eq(entries.collection, input.collection)];
        if (input.status) {
          conditions.push(eq(entries.status, input.status));
        }
        if (input.search && input.search.trim() !== "") {
          const pattern = `%${input.search.trim()}%`;
          const searchCond = or(like(entries.title, pattern), like(entries.slug, pattern));
          if (searchCond) {
            conditions.push(searchCond);
          }
        }

        const whereClause = conditions.length === 1 ? conditions[0] : and(...conditions);
        const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
        const offset = Math.max(input.offset ?? 0, 0);

        const [rows, totalRows] = yield* Effect.all([
          database.query("entries.list", (db) =>
            db
              .select()
              .from(entries)
              .where(whereClause)
              .orderBy(desc(entries.updatedAt))
              .limit(limit)
              .offset(offset),
          ),
          database.query("entries.count", (db) =>
            db.select({ value: count() }).from(entries).where(whereClause),
          ),
        ]);

        return {
          entries: rows.map(mapEntryRow),
          total: totalRows[0]?.value ?? 0,
        };
      });

      const getEntry = Effect.fn("ContentService.getEntry")(function* (id: string) {
        const rows = yield* database.query("entries.get", (db) =>
          db.select().from(entries).where(eq(entries.id, id)).limit(1),
        );
        const row = rows[0];
        if (!row) {
          return yield* new NotFoundError({
            resource: "entry",
            id,
            message: `Entry ${id} not found`,
          });
        }
        return mapEntryRow(row);
      });

      const getEntryBySlug = Effect.fn("ContentService.getEntryBySlug")(function* (input: {
        readonly collection: string;
        readonly slug: string;
        readonly includeDrafts?: boolean;
      }) {
        const def = getCollectionDefinition(input.collection);
        if (!def) {
          return yield* new NotFoundError({
            resource: "collection",
            id: input.collection,
            message: `Collection "${input.collection}" not found`,
          });
        }

        const conditions = [eq(entries.collection, input.collection), eq(entries.slug, input.slug)];
        if (!input.includeDrafts) {
          conditions.push(eq(entries.status, "published"));
        }

        const rows = yield* database.query("entries.bySlug", (db) =>
          db
            .select()
            .from(entries)
            .where(and(...conditions))
            .limit(1),
        );

        const row = rows[0];
        if (!row) {
          return yield* new NotFoundError({
            resource: "entry",
            id: `${input.collection}/${input.slug}`,
            message: `No entry found for ${input.collection}/${input.slug}`,
          });
        }
        return mapEntryRow(row);
      });

      const createEntry = Effect.fn("ContentService.createEntry")(function* (input: {
        readonly collection: string;
        readonly title?: string;
        readonly slug?: string;
        readonly status?: EntryStatus;
        readonly data: object;
        readonly actorId?: string | null;
      }) {
        const def = getCollectionDefinition(input.collection);
        if (!def) {
          return yield* new NotFoundError({
            resource: "collection",
            id: input.collection,
            message: `Collection "${input.collection}" not found`,
          });
        }

        const status: EntryStatus = input.status ?? "draft";
        const inputMap = new Map<string, unknown>(Object.entries(input.data));
        const rawTitleField = inputMap.get(def.titleField);
        const titleCandidate =
          input.title ?? (typeof rawTitleField === "string" ? rawTitleField : "");
        const title = titleCandidate.trim() || `Untitled ${def.singularLabel}`;

        const slugField = def.slugField;
        const rawSlugField = slugField ? inputMap.get(slugField) : undefined;
        const rawSlug = input.slug ?? (typeof rawSlugField === "string" ? rawSlugField : "");
        const resolvedSlug =
          slugify(rawSlug || title) || `entry-${crypto.randomUUID().slice(0, 8)}`;

        const mergedInput: object = {
          ...input.data,
          [def.titleField]: title,
          ...(slugField ? { [slugField]: resolvedSlug } : null),
        };

        const validation = validateFieldData(def.fields, mergedInput, {
          partial: status === "draft",
        });
        if (!validation.ok) {
          return yield* new ValidationError({
            message: "Please fix the highlighted fields before saving.",
            fields: validation.errors,
          });
        }

        const duplicate = yield* database.query("entries.checkSlug", (db) =>
          db
            .select({ id: entries.id })
            .from(entries)
            .where(and(eq(entries.collection, input.collection), eq(entries.slug, resolvedSlug)))
            .limit(1),
        );
        if (duplicate.length > 0) {
          return yield* new ConflictError({
            message: `An entry with slug "${resolvedSlug}" already exists in ${def.label}.`,
          });
        }

        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const publishedAt = status === "published" ? now : null;

        yield* database.query("entries.insert", (db) =>
          db.insert(entries).values({
            id,
            collection: input.collection,
            slug: resolvedSlug,
            title,
            status,
            data: validation.data,
            publishedAt,
            createdBy: input.actorId ?? null,
            updatedBy: input.actorId ?? null,
            createdAt: now,
            updatedAt: now,
          }),
        );

        yield* database.query("entryRevisions.insertInitial", (db) =>
          db.insert(entryRevisions).values({
            id: crypto.randomUUID(),
            entryId: id,
            version: 1,
            title,
            slug: resolvedSlug,
            status,
            data: validation.data,
            createdBy: input.actorId ?? null,
            createdAt: now,
          }),
        );

        return {
          id,
          collection: input.collection,
          slug: resolvedSlug,
          title,
          status,
          data: validation.data,
          publishedAt,
          createdBy: input.actorId ?? null,
          updatedBy: input.actorId ?? null,
          createdAt: now,
          updatedAt: now,
        };
      });

      const updateEntry = Effect.fn("ContentService.updateEntry")(function* (
        id: string,
        input: {
          readonly title?: string;
          readonly slug?: string;
          readonly status?: EntryStatus;
          readonly data?: object;
          readonly actorId?: string | null;
        },
      ) {
        const existing = yield* getEntry(id);
        const def = getCollectionDefinition(existing.collection);
        if (!def) {
          return yield* new NotFoundError({
            resource: "collection",
            id: existing.collection,
            message: `Collection "${existing.collection}" not found`,
          });
        }

        const nextStatus = input.status ?? existing.status;
        const baseData: object = {
          ...existing.data,
          ...(input.data ?? null),
        };
        const baseMap = new Map<string, unknown>(Object.entries(baseData));

        const rawTitle = baseMap.get(def.titleField);
        const nextTitle =
          (input.title ?? (typeof rawTitle === "string" ? rawTitle : existing.title)).trim() ||
          existing.title;

        const slugField = def.slugField;
        const rawSlug = slugField ? baseMap.get(slugField) : undefined;
        const nextSlugRaw = input.slug ?? (typeof rawSlug === "string" ? rawSlug : existing.slug);
        const nextSlug = slugify(nextSlugRaw) || existing.slug;

        const mergedData: object = {
          ...baseData,
          [def.titleField]: nextTitle,
          ...(slugField ? { [slugField]: nextSlug } : null),
        };

        const validation = validateFieldData(def.fields, mergedData, {
          partial: nextStatus === "draft",
        });
        if (!validation.ok) {
          return yield* new ValidationError({
            message: "Please fix the highlighted fields before publishing.",
            fields: validation.errors,
          });
        }

        if (nextSlug !== existing.slug) {
          const dup = yield* database.query("entries.checkSlugUpdate", (db) =>
            db
              .select({ id: entries.id })
              .from(entries)
              .where(and(eq(entries.collection, existing.collection), eq(entries.slug, nextSlug)))
              .limit(1),
          );
          if (dup[0] && dup[0].id !== id) {
            return yield* new ConflictError({
              message: `Another entry in ${def.label} already uses slug "${nextSlug}".`,
            });
          }
        }

        const now = new Date().toISOString();
        const publishedAt =
          nextStatus === "published" ? (existing.publishedAt ?? now) : existing.publishedAt;

        yield* database.query("entries.update", (db) =>
          db
            .update(entries)
            .set({
              title: nextTitle,
              slug: nextSlug,
              status: nextStatus,
              data: validation.data,
              publishedAt,
              updatedBy: input.actorId ?? existing.updatedBy,
              updatedAt: now,
            })
            .where(eq(entries.id, id)),
        );

        const latestRev = yield* database.query("entryRevisions.latest", (db) =>
          db
            .select({ version: entryRevisions.version })
            .from(entryRevisions)
            .where(eq(entryRevisions.entryId, id))
            .orderBy(desc(entryRevisions.version))
            .limit(1),
        );
        const nextVersion = (latestRev[0]?.version ?? 0) + 1;

        yield* database.query("entryRevisions.insert", (db) =>
          db.insert(entryRevisions).values({
            id: crypto.randomUUID(),
            entryId: id,
            version: nextVersion,
            title: nextTitle,
            slug: nextSlug,
            status: nextStatus,
            data: validation.data,
            createdBy: input.actorId ?? null,
            createdAt: now,
          }),
        );

        return {
          ...existing,
          title: nextTitle,
          slug: nextSlug,
          status: nextStatus,
          data: validation.data,
          publishedAt,
          updatedBy: input.actorId ?? existing.updatedBy,
          updatedAt: now,
        };
      });

      const deleteEntry = Effect.fn("ContentService.deleteEntry")(function* (id: string) {
        yield* getEntry(id);
        yield* database.query("entries.delete", (db) =>
          db.delete(entries).where(eq(entries.id, id)),
        );
      });

      const listRevisions = Effect.fn("ContentService.listRevisions")(function* (entryId: string) {
        yield* getEntry(entryId);
        const rows = yield* database.query("entryRevisions.list", (db) =>
          db
            .select()
            .from(entryRevisions)
            .where(eq(entryRevisions.entryId, entryId))
            .orderBy(desc(entryRevisions.version))
            .limit(25),
        );
        return rows.map((row) => ({
          id: row.id,
          entryId: row.entryId,
          version: row.version,
          title: row.title,
          slug: row.slug,
          status: row.status,
          data: row.data,
          createdBy: row.createdBy,
          createdAt: row.createdAt,
        }));
      });

      const restoreRevision = Effect.fn("ContentService.restoreRevision")(function* (
        entryId: string,
        revisionId: string,
        actorId?: string | null,
      ) {
        const existing = yield* getEntry(entryId);
        const rows = yield* database.query("entryRevisions.get", (db) =>
          db
            .select()
            .from(entryRevisions)
            .where(and(eq(entryRevisions.id, revisionId), eq(entryRevisions.entryId, entryId)))
            .limit(1),
        );
        const rev = rows[0];
        if (!rev) {
          return yield* new NotFoundError({
            resource: "revision",
            id: revisionId,
            message: `Revision ${revisionId} not found`,
          });
        }

        const now = new Date().toISOString();
        yield* database.query("entries.restore", (db) =>
          db
            .update(entries)
            .set({
              title: rev.title,
              slug: rev.slug,
              status: rev.status,
              data: rev.data,
              updatedBy: actorId ?? existing.updatedBy,
              updatedAt: now,
            })
            .where(eq(entries.id, entryId)),
        );

        const latestRev = yield* database.query("entryRevisions.latest", (db) =>
          db
            .select({ version: entryRevisions.version })
            .from(entryRevisions)
            .where(eq(entryRevisions.entryId, entryId))
            .orderBy(desc(entryRevisions.version))
            .limit(1),
        );

        yield* database.query("entryRevisions.insertRestore", (db) =>
          db.insert(entryRevisions).values({
            id: crypto.randomUUID(),
            entryId,
            version: (latestRev[0]?.version ?? 0) + 1,
            title: rev.title,
            slug: rev.slug,
            status: rev.status,
            data: rev.data,
            createdBy: actorId ?? null,
            createdAt: now,
          }),
        );

        return {
          ...existing,
          title: rev.title,
          slug: rev.slug,
          status: rev.status,
          data: rev.data,
          updatedBy: actorId ?? existing.updatedBy,
          updatedAt: now,
        };
      });

      const getGlobal = Effect.fn("ContentService.getGlobal")(function* (slug: string) {
        const def = getGlobalDefinition(slug);
        if (!def) {
          return yield* new NotFoundError({
            resource: "global",
            id: slug,
            message: `Global "${slug}" is not defined in loom.config.ts`,
          });
        }

        const rows = yield* database.query("globals.get", (db) =>
          db.select().from(globals).where(eq(globals.slug, slug)).limit(1),
        );
        const row = rows[0];
        if (row) {
          return {
            slug: row.slug,
            data: row.data,
            updatedBy: row.updatedBy,
            updatedAt: row.updatedAt,
          };
        }

        const defaults: EntryData = {};
        for (const [key, field] of Object.entries(def.fields)) {
          defaults[key] = field.defaultValue ?? null;
        }
        return {
          slug,
          data: defaults,
          updatedBy: null,
          updatedAt: new Date(0).toISOString(),
        };
      });

      const upsertGlobal = Effect.fn("ContentService.upsertGlobal")(function* (
        slug: string,
        data: object,
        actorId?: string | null,
      ) {
        const def = getGlobalDefinition(slug);
        if (!def) {
          return yield* new NotFoundError({
            resource: "global",
            id: slug,
            message: `Global "${slug}" not found`,
          });
        }

        const validation = validateFieldData(def.fields, data);
        if (!validation.ok) {
          return yield* new ValidationError({
            message: "Please fix the highlighted fields before saving.",
            fields: validation.errors,
          });
        }

        const now = new Date().toISOString();
        yield* database.query("globals.upsert", (db) =>
          db
            .insert(globals)
            .values({
              slug,
              data: validation.data,
              updatedBy: actorId ?? null,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: globals.slug,
              set: {
                data: validation.data,
                updatedBy: actorId ?? null,
                updatedAt: now,
              },
            }),
        );

        return {
          slug,
          data: validation.data,
          updatedBy: actorId ?? null,
          updatedAt: now,
        };
      });

      const getStats = Effect.fn("ContentService.getStats")(function* () {
        const [allEntries, mediaCountRows, keyCountRows] = yield* Effect.all([
          database.query("stats.entries", (db) =>
            db.select().from(entries).orderBy(desc(entries.updatedAt)),
          ),
          database.query("stats.media", (db) => db.select({ value: count() }).from(media)),
          database.query("stats.keys", (db) => db.select({ value: count() }).from(apiKeys)),
        ]);

        const collectionList = listCollectionDefinitions();
        const collections = collectionList.map((col) => {
          const matching = allEntries.filter((e) => e.collection === col.slug);
          return {
            slug: col.slug,
            label: col.label,
            total: matching.length,
            published: matching.filter((e) => e.status === "published").length,
            drafts: matching.filter((e) => e.status === "draft").length,
          };
        });

        return {
          totalEntries: allEntries.length,
          publishedEntries: allEntries.filter((e) => e.status === "published").length,
          draftEntries: allEntries.filter((e) => e.status === "draft").length,
          mediaCount: mediaCountRows[0]?.value ?? 0,
          apiKeyCount: keyCountRows[0]?.value ?? 0,
          collections,
          recentEntries: allEntries.slice(0, 6).map(mapEntryRow),
        };
      });

      return ContentService.of({
        listEntries,
        getEntry,
        getEntryBySlug,
        createEntry,
        updateEntry,
        deleteEntry,
        listRevisions,
        restoreRevision,
        getGlobal,
        upsertGlobal,
        getStats,
      });
    }),
  );
}
