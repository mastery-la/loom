import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";

import { UnauthorizedError } from "../../errors.ts";
import { ApiKeyService } from "../../services/api-keys.ts";
import { BootstrapService } from "../../services/bootstrap.ts";
import { ContentService } from "../../services/content.ts";
import { MediaService } from "../../services/media.ts";
import {
  getBearerToken,
  getRouteParam,
  getSearchParams,
  getWebHeaders,
  json,
  withErrorBoundary,
} from "../helpers.ts";

import type { ImageTransformParams } from "../../services/media-storage.ts";
import type { EntryStatus } from "@loom/schema";

const authorizePreviewIfRequested = Effect.fn("delivery.authorizePreview")(function* (
  previewRequested: boolean,
) {
  if (!previewRequested) {
    return false;
  }
  const token = yield* getBearerToken();
  if (!token) {
    return yield* new UnauthorizedError({
      message: "A valid Bearer API key with 'read:drafts' scope is required for preview mode.",
    });
  }
  const apiKeyService = yield* ApiKeyService;
  const verified = yield* apiKeyService.verify(token);
  if (!verified || !verified.scopes.includes("read:drafts")) {
    return yield* new UnauthorizedError({
      message: "API key is invalid or lacks the 'read:drafts' scope.",
    });
  }
  return true;
});

function parseNumberParam(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
}

export const DeliveryRoutes = Layer.mergeAll(
  // Public Content Delivery: list entries in a collection
  HttpRouter.add(
    "GET",
    "/api/content/:collection",
    withErrorBoundary(
      Effect.gen(function* () {
        const bootstrap = yield* BootstrapService;
        yield* bootstrap.seedIfEmpty();

        const collection = yield* getRouteParam("collection");
        const params = yield* getSearchParams();
        const preview = yield* authorizePreviewIfRequested(params.get("preview") === "true");

        const statusParam = params.get("status");
        const status: EntryStatus | undefined = preview
          ? statusParam === "draft" || statusParam === "published" || statusParam === "archived"
            ? statusParam
            : undefined
          : "published";

        const content = yield* ContentService;
        const result = yield* content.listEntries({
          collection,
          status,
          search: params.get("search") ?? undefined,
          limit: parseNumberParam(params.get("limit")),
          offset: params.get("offset") ? Number(params.get("offset")) : undefined,
        });
        return json(result);
      }),
    ),
  ),

  // Public Content Delivery: fetch entry by slug
  HttpRouter.add(
    "GET",
    "/api/content/:collection/:slug",
    withErrorBoundary(
      Effect.gen(function* () {
        const bootstrap = yield* BootstrapService;
        yield* bootstrap.seedIfEmpty();

        const collection = yield* getRouteParam("collection");
        const slug = yield* getRouteParam("slug");
        const params = yield* getSearchParams();
        const includeDrafts = yield* authorizePreviewIfRequested(params.get("preview") === "true");

        const content = yield* ContentService;
        const entry = yield* content.getEntryBySlug({
          collection,
          slug,
          includeDrafts,
        });
        return json({ entry });
      }),
    ),
  ),

  // Public Content Delivery: fetch global document
  HttpRouter.add(
    "GET",
    "/api/globals/:slug",
    withErrorBoundary(
      Effect.gen(function* () {
        const bootstrap = yield* BootstrapService;
        yield* bootstrap.seedIfEmpty();

        const slug = yield* getRouteParam("slug");
        const content = yield* ContentService;
        const global = yield* content.getGlobal(slug);
        return json({ global });
      }),
    ),
  ),

  // Edge Media Delivery with on-the-fly Cloudflare Images transforms (?w=&h=&fit=&f=&q=)
  HttpRouter.add(
    "GET",
    "/media/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        const id = yield* getRouteParam("id");
        const params = yield* getSearchParams();
        const headers = yield* getWebHeaders();

        const fitParam = params.get("fit");
        const fit =
          fitParam === "scale-down" ||
          fitParam === "contain" ||
          fitParam === "cover" ||
          fitParam === "crop" ||
          fitParam === "pad"
            ? fitParam
            : undefined;

        const formatParam = params.get("f") ?? params.get("format");
        const format =
          formatParam === "auto" ||
          formatParam === "webp" ||
          formatParam === "avif" ||
          formatParam === "jpeg" ||
          formatParam === "png"
            ? formatParam
            : undefined;

        const transforms: ImageTransformParams = {
          width: parseNumberParam(params.get("w") ?? params.get("width")),
          height: parseNumberParam(params.get("h") ?? params.get("height")),
          fit,
          format,
          quality: parseNumberParam(params.get("q") ?? params.get("quality")),
        };

        const mediaService = yield* MediaService;
        const webResponse = yield* mediaService.serve({
          id,
          transforms,
          acceptHeader: headers.get("accept"),
        });
        return HttpServerResponse.fromWeb(webResponse);
      }),
    ),
  ),
);
