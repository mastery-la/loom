import { media } from "@loom/db";
import type { MediaAsset } from "@loom/schema";
import { desc, eq, like, or } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { LoomEnv } from "../env.ts";
import { DatabaseError, NotFoundError, StorageError, ValidationError } from "../errors.ts";
import { Database } from "./database.ts";
import { MediaStorage, type ImageTransformParams } from "./media-storage.ts";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "upload.bin";
}

function buildAssetUrl(row: typeof media.$inferSelect, cfImagesHash?: string): string {
  if (row.cfImageId && cfImagesHash) {
    return `https://imagedelivery.net/${cfImagesHash}/${row.cfImageId}/public`;
  }
  return `/media/${row.id}`;
}

export class MediaService extends Context.Service<
  MediaService,
  {
    readonly upload: (input: {
      readonly filename: string;
      readonly mimeType: string;
      readonly bytes: Uint8Array;
      readonly alt?: string;
      readonly folder?: string;
      readonly actorId?: string | null;
    }) => Effect.Effect<
      MediaAsset,
      ValidationError | StorageError | DatabaseError,
      LoomEnv
    >;
    readonly list: (input?: {
      readonly search?: string;
      readonly folder?: string;
      readonly limit?: number;
    }) => Effect.Effect<MediaAsset[], DatabaseError, LoomEnv>;
    readonly get: (
      id: string,
    ) => Effect.Effect<MediaAsset, NotFoundError | DatabaseError, LoomEnv>;
    readonly update: (
      id: string,
      input: { readonly alt?: string; readonly folder?: string },
    ) => Effect.Effect<MediaAsset, NotFoundError | DatabaseError, LoomEnv>;
    readonly remove: (
      id: string,
    ) => Effect.Effect<void, NotFoundError | StorageError | DatabaseError, LoomEnv>;
    readonly serve: (input: {
      readonly id: string;
      readonly transforms: ImageTransformParams;
      readonly acceptHeader: string | null;
    }) => Effect.Effect<Response, NotFoundError | StorageError | DatabaseError, LoomEnv>;
  }
>()("loom/api/services/MediaService") {
  static readonly layer = Layer.effect(
    MediaService,
    Effect.gen(function* () {
      const database = yield* Database;
      const storage = yield* MediaStorage;

      const mapRow = (row: typeof media.$inferSelect, cfImagesHash?: string): MediaAsset => ({
        id: row.id,
        r2Key: row.r2Key,
        cfImageId: row.cfImageId,
        filename: row.filename,
        mimeType: row.mimeType,
        size: row.size,
        width: row.width,
        height: row.height,
        alt: row.alt,
        folder: row.folder,
        url: buildAssetUrl(row, cfImagesHash),
        uploadedBy: row.uploadedBy,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      });

      const upload = Effect.fn("MediaService.upload")(function* (input: {
        readonly filename: string;
        readonly mimeType: string;
        readonly bytes: Uint8Array;
        readonly alt?: string;
        readonly folder?: string;
        readonly actorId?: string | null;
      }) {
        if (input.bytes.byteLength === 0) {
          return yield* new ValidationError({ message: "Uploaded file is empty." });
        }
        if (input.bytes.byteLength > MAX_UPLOAD_BYTES) {
          return yield* new ValidationError({
            message: "File exceeds the 25 MB upload limit.",
          });
        }

        const { env } = yield* LoomEnv;
        const id = crypto.randomUUID();
        const safeName = sanitizeFilename(input.filename);
        const folder = (input.folder?.trim() || "library").replace(/[^a-z0-9/_-]+/gi, "");
        const r2Key = `${folder}/${id}-${safeName}`;
        const mimeType = input.mimeType || "application/octet-stream";

        // Inspect image dimensions via Cloudflare Images binding when applicable
        const dimensions = mimeType.startsWith("image/")
          ? yield* storage.inspectImage(input.bytes)
          : null;

        yield* storage.put({
          key: r2Key,
          body: input.bytes,
          contentType: mimeType,
          customMetadata: {
            mediaId: id,
            filename: input.filename,
          },
        });

        const now = new Date().toISOString();
        const row: typeof media.$inferInsert = {
          id,
          r2Key,
          cfImageId: null,
          filename: input.filename,
          mimeType,
          size: input.bytes.byteLength,
          width: dimensions?.width ?? null,
          height: dimensions?.height ?? null,
          alt: input.alt?.trim() ?? "",
          folder,
          uploadedBy: input.actorId ?? null,
          createdAt: now,
          updatedAt: now,
        };

        yield* database.query("media.insert", (db) => db.insert(media).values(row));

        return mapRow(row as typeof media.$inferSelect, env.LOOM_CF_IMAGES_HASH);
      });

      const list = Effect.fn("MediaService.list")(function* (input?: {
        readonly search?: string;
        readonly folder?: string;
        readonly limit?: number;
      }) {
        const { env } = yield* LoomEnv;
        const limit = Math.min(Math.max(input?.limit ?? 60, 1), 120);

        const rows = yield* database.query("media.list", (db) => {
          if (input?.search && input.search.trim() !== "") {
            const pattern = `%${input.search.trim()}%`;
            return db
              .select()
              .from(media)
              .where(or(like(media.filename, pattern), like(media.alt, pattern)))
              .orderBy(desc(media.createdAt))
              .limit(limit);
          }
          if (input?.folder && input.folder.trim() !== "") {
            return db
              .select()
              .from(media)
              .where(eq(media.folder, input.folder.trim()))
              .orderBy(desc(media.createdAt))
              .limit(limit);
          }
          return db.select().from(media).orderBy(desc(media.createdAt)).limit(limit);
        });

        return rows.map((row) => mapRow(row, env.LOOM_CF_IMAGES_HASH));
      });

      const get = Effect.fn("MediaService.get")(function* (id: string) {
        const { env } = yield* LoomEnv;
        const rows = yield* database.query("media.get", (db) =>
          db.select().from(media).where(eq(media.id, id)).limit(1),
        );
        const row = rows[0];
        if (!row) {
          return yield* new NotFoundError({
            resource: "media",
            id,
            message: `Media asset ${id} not found`,
          });
        }
        return mapRow(row, env.LOOM_CF_IMAGES_HASH);
      });

      const update = Effect.fn("MediaService.update")(function* (
        id: string,
        input: { readonly alt?: string; readonly folder?: string },
      ) {
        const existing = yield* get(id);
        const now = new Date().toISOString();
        const nextAlt = input.alt !== undefined ? input.alt : existing.alt;
        const nextFolder = input.folder !== undefined ? input.folder : existing.folder;

        yield* database.query("media.update", (db) =>
          db
            .update(media)
            .set({ alt: nextAlt, folder: nextFolder, updatedAt: now })
            .where(eq(media.id, id)),
        );

        return {
          ...existing,
          alt: nextAlt,
          folder: nextFolder,
          updatedAt: now,
        };
      });

      const remove = Effect.fn("MediaService.remove")(function* (id: string) {
        const existing = yield* get(id);
        yield* storage.remove(existing.r2Key);
        yield* database.query("media.delete", (db) =>
          db.delete(media).where(eq(media.id, id)),
        );
      });

      const serve = Effect.fn("MediaService.serve")(function* ({
        id,
        transforms,
        acceptHeader,
      }) {
        const asset = yield* get(id);
        const object = yield* storage.get(asset.r2Key);
        if (!object) {
          return yield* new NotFoundError({
            resource: "media-object",
            id,
            message: `Stored media file for ${id} is missing from R2`,
          });
        }

        const hasTransform =
          asset.mimeType.startsWith("image/") &&
          asset.mimeType !== "image/svg+xml" &&
          (transforms.width !== undefined ||
            transforms.height !== undefined ||
            transforms.fit !== undefined ||
            transforms.format !== undefined ||
            transforms.quality !== undefined);

        if (hasTransform) {
          const [transformStream, fallbackStream] = object.body.tee();
          const transformed = yield* storage.transformImage({
            stream: transformStream,
            transforms,
            acceptHeader,
          });
          if (transformed) {
            const headers = new Headers(transformed.headers);
            headers.set("Cache-Control", "public, max-age=31536000, immutable");
            headers.set("Vary", "Accept");
            headers.set("X-Loom-Image-Transform", "cloudflare-images");
            return new Response(transformed.body, {
              status: transformed.status,
              headers,
            });
          }

          return new Response(fallbackStream, {
            status: 200,
            headers: {
              "Content-Type": asset.mimeType,
              "Cache-Control": "public, max-age=31536000, immutable",
              "ETag": object.httpEtag,
            },
          });
        }

        return new Response(object.body, {
          status: 200,
          headers: {
            "Content-Type": asset.mimeType,
            "Cache-Control": "public, max-age=31536000, immutable",
            "ETag": object.httpEtag,
          },
        });
      });

      return MediaService.of({ upload, list, get, update, remove, serve });
    }),
  );
}
