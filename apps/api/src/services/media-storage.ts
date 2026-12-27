import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { StorageError } from "../errors.ts";

export interface ImageTransformParams {
  readonly width?: number;
  readonly height?: number;
  readonly fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
  readonly format?: "auto" | "webp" | "avif" | "jpeg" | "png";
  readonly quality?: number;
}

export interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

function resolveOutputFormat(
  requested: ImageTransformParams["format"],
  acceptHeader: string | null,
): "image/avif" | "image/webp" | "image/jpeg" | "image/png" {
  if (requested === "avif") {
    return "image/avif";
  }
  if (requested === "webp") {
    return "image/webp";
  }
  if (requested === "png") {
    return "image/png";
  }
  if (requested === "jpeg") {
    return "image/jpeg";
  }
  if (acceptHeader?.includes("image/avif")) {
    return "image/avif";
  }
  if (acceptHeader?.includes("image/webp")) {
    return "image/webp";
  }
  return "image/jpeg";
}

export class MediaStorage extends Context.Service<
  MediaStorage,
  {
    readonly put: (input: {
      readonly key: string;
      readonly body: ArrayBuffer | Uint8Array;
      readonly contentType: string;
      readonly customMetadata?: Record<string, string>;
    }) => Effect.Effect<void, StorageError, LoomEnv>;
    readonly get: (key: string) => Effect.Effect<R2ObjectBody | null, StorageError, LoomEnv>;
    readonly remove: (key: string) => Effect.Effect<void, StorageError, LoomEnv>;
    readonly inspectImage: (
      bytes: Uint8Array,
    ) => Effect.Effect<ImageDimensions | null, never, LoomEnv>;
    readonly transformImage: (input: {
      readonly stream: ReadableStream<Uint8Array>;
      readonly transforms: ImageTransformParams;
      readonly acceptHeader: string | null;
    }) => Effect.Effect<Response | null, never, LoomEnv>;
  }
>()("loom/api/services/MediaStorage") {
  static readonly layer = Layer.succeed(
    MediaStorage,
    MediaStorage.of({
      put: Effect.fn("MediaStorage.put")(function* (input) {
        const { env } = yield* LoomEnv;
        yield* Effect.tryPromise({
          try: () =>
            env.MEDIA.put(input.key, input.body, {
              httpMetadata: {
                contentType: input.contentType,
                cacheControl: "public, max-age=31536000, immutable",
              },
              customMetadata: input.customMetadata,
            }),
          catch: (cause) =>
            new StorageError({
              operation: "r2.put",
              message: cause instanceof Error ? cause.message : "Failed to upload object to R2",
              cause,
            }),
        });
      }),

      get: Effect.fn("MediaStorage.get")(function* (key: string) {
        const { env } = yield* LoomEnv;
        return yield* Effect.tryPromise({
          try: () => env.MEDIA.get(key),
          catch: (cause) =>
            new StorageError({
              operation: "r2.get",
              message: cause instanceof Error ? cause.message : "Failed to read object from R2",
              cause,
            }),
        });
      }),

      remove: Effect.fn("MediaStorage.remove")(function* (key: string) {
        const { env } = yield* LoomEnv;
        yield* Effect.tryPromise({
          try: () => env.MEDIA.delete(key),
          catch: (cause) =>
            new StorageError({
              operation: "r2.delete",
              message: cause instanceof Error ? cause.message : "Failed to delete object from R2",
              cause,
            }),
        });
      }),

      inspectImage: Effect.fn("MediaStorage.inspectImage")(function* (bytes: Uint8Array) {
        const { env } = yield* LoomEnv;
        const imagesBinding = env.IMAGES;
        if (!imagesBinding) {
          return null;
        }

        return yield* Effect.tryPromise({
          try: async () => {
            const stream = new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(bytes);
                controller.close();
              },
            });
            const info = await imagesBinding.info(stream);
            if ("width" in info && "height" in info) {
              return { width: info.width, height: info.height };
            }
            return null;
          },
          catch: () => null,
        }).pipe(Effect.catch(() => Effect.succeed(null)));
      }),

      transformImage: Effect.fn("MediaStorage.transformImage")(function* ({
        stream,
        transforms,
        acceptHeader,
      }) {
        const { env } = yield* LoomEnv;
        const imagesBinding = env.IMAGES;
        if (!imagesBinding) {
          return null;
        }

        return yield* Effect.tryPromise({
          try: async () => {
            const format = resolveOutputFormat(transforms.format, acceptHeader);
            const result = await imagesBinding
              .input(stream)
              .transform({
                width: transforms.width,
                height: transforms.height,
                fit: transforms.fit,
              })
              .output({
                format,
                quality: transforms.quality ?? 85,
              });
            return result.response();
          },
          catch: () => null,
        }).pipe(Effect.catch(() => Effect.succeed(null)));
      }),
    }),
  );
}
