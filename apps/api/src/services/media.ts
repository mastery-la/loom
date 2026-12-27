import { media } from "@loom/db";
import { desc, eq, like, or } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { NotFoundError, ValidationError } from "../errors.ts";
import { Database } from "./database.ts";
import { MediaStorage } from "./media-storage.ts";

import type { DatabaseError, StorageError } from "../errors.ts";
import type { ImageTransformParams } from "./media-storage.ts";
import type { MediaAsset } from "@loom/schema";

function mapMediaRow(row: typeof media.$inferSelect, cfImagesHash?: string): MediaAsset {
  return {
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
  };
}

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9._-]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
  return cleaned || "upload.bin";
}

function buildAssetUrl(
  asset: { readonly id: string; readonly cfImageId: string | null },
  cfImagesHash?: string,
): string {
  if (asset.cfImageId && cfImagesHash) {
    return `https://imagedelivery.net/${cfImagesHash}/${asset.cfImageId}/public`;
  }
  return `/media/${asset.id}`;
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
    }) => Effect.Effect<MediaAsset, ValidationError | StorageError | DatabaseError, LoomEnv>;
    readonly list: (input?: {
      readonly search?: string;
      readonly folder?: string;
      readonly limit?: number;
    }) => Effect.Effect<Array<MediaAsset>, DatabaseError, LoomEnv>;
    readonly get: (id: string) => Effect.Effect<MediaAsset, NotFoundError | DatabaseError, LoomEnv>;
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
        const folder = (input.folder?.trim() || "library").replaceAll(/[^a-z0-9/_-]+/gi, "");
        const r2Key = `${folder}/${id}-${safeName}`;
        const mimeType = input.mimeType || "application/octet-stream";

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
        const inserted: typeof media.$inferSelect = {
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

        yield* database.query("media.insert", (db) => db.insert(media).values(inserted));

        return mapMediaRow(inserted, env.LOOM_CF_IMAGES_HASH);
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

        return rows.map((row) => mapMediaRow(row, env.LOOM_CF_IMAGES_HASH));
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
        return mapMediaRow(row, env.LOOM_CF_IMAGES_HASH);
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
        yield* database.query("media.delete", (db) => db.delete(media).where(eq(media.id, id)));
      });

      const serve = Effect.fn("MediaService.serve")(function* (input: {
        readonly id: string;
        readonly transforms: ImageTransformParams;
        readonly acceptHeader: string | null;
      }) {
        const { id, transforms, acceptHeader } = input;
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
          const bytes = new Uint8Array(yield* Effect.promise(() => object.arrayBuffer()));
          const transformStream = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(bytes);
              controller.close();
            },
          });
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

          return new Response(bytes, {
            status: 200,
            headers: {
              "Content-Type": asset.mimeType,
              "Cache-Control": "public, max-age=31536000, immutable",
              ETag: object.httpEtag,
            },
          });
        }

        return new Response(object.body, {
          status: 200,
          headers: {
            "Content-Type": asset.mimeType,
            "Cache-Control": "public, max-age=31536000, immutable",
            ETag: object.httpEtag,
          },
        });
      });

      return MediaService.of({ upload, list, get, update, remove, serve });
    }),
  );
}
