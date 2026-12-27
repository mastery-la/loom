import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";

import { ValidationError } from "../../errors.ts";
import { ApiKeyService } from "../../services/api-keys.ts";
import { AuthService } from "../../services/auth.ts";
import { BootstrapService } from "../../services/bootstrap.ts";
import { ContentService } from "../../services/content.ts";
import { MediaService } from "../../services/media.ts";
import {
  getRouteParam,
  getSearchParams,
  getWebHeaders,
  getWebRequest,
  json,
  readJsonObject,
  readOptionalObject,
  readOptionalString,
  readOptionalStringArray,
  withErrorBoundary,
} from "../helpers.ts";

import type { EntryStatus } from "@loom/schema";

const requireAdmin = Effect.fn("admin.requireAdmin")(function* () {
  const auth = yield* AuthService;
  const headers = yield* getWebHeaders();
  return yield* auth.requireUser(headers);
});

function parseStatus(value: string | undefined): EntryStatus | undefined {
  if (value === "draft" || value === "published" || value === "archived") {
    return value;
  }
  return undefined;
}

function isUploadedFile(value: unknown): value is Blob & { readonly name?: string } {
  return typeof value === "object" && value !== null && "arrayBuffer" in value;
}

export const AdminRoutes = Layer.mergeAll(
  HttpRouter.add(
    "GET",
    "/api/admin/stats",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const bootstrap = yield* BootstrapService;
        yield* bootstrap.seedIfEmpty();
        const content = yield* ContentService;
        const stats = yield* content.getStats();
        return json({ stats });
      }),
    ),
  ),

  HttpRouter.add(
    "POST",
    "/api/admin/seed",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const bootstrap = yield* BootstrapService;
        const result = yield* bootstrap.seedIfEmpty();
        return json(result);
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/collections/:collection/entries",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const collection = yield* getRouteParam("collection");
        const params = yield* getSearchParams();
        const status = parseStatus(params.get("status") ?? undefined);
        const search = params.get("search") ?? undefined;
        const limit = params.get("limit") ? Number(params.get("limit")) : undefined;
        const offset = params.get("offset") ? Number(params.get("offset")) : undefined;

        const content = yield* ContentService;
        const result = yield* content.listEntries({
          collection,
          status,
          search,
          limit,
          offset,
        });
        return json(result);
      }),
    ),
  ),

  HttpRouter.add(
    "POST",
    "/api/admin/collections/:collection/entries",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const collection = yield* getRouteParam("collection");
        const body = yield* readJsonObject();

        const content = yield* ContentService;
        const entry = yield* content.createEntry({
          collection,
          title: readOptionalString(body, "title"),
          slug: readOptionalString(body, "slug"),
          status: parseStatus(readOptionalString(body, "status")),
          data: readOptionalObject(body, "data") ?? {},
          actorId: user.id,
        });
        return json({ entry }, 201);
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/entries/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const content = yield* ContentService;
        const entry = yield* content.getEntry(id);
        return json({ entry });
      }),
    ),
  ),

  HttpRouter.add(
    "PATCH",
    "/api/admin/entries/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const body = yield* readJsonObject();
        const content = yield* ContentService;
        const entry = yield* content.updateEntry(id, {
          title: readOptionalString(body, "title"),
          slug: readOptionalString(body, "slug"),
          status: parseStatus(readOptionalString(body, "status")),
          data: readOptionalObject(body, "data"),
          actorId: user.id,
        });
        return json({ entry });
      }),
    ),
  ),

  HttpRouter.add(
    "DELETE",
    "/api/admin/entries/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const content = yield* ContentService;
        yield* content.deleteEntry(id);
        return json({ deleted: true });
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/entries/:id/revisions",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const content = yield* ContentService;
        const revisions = yield* content.listRevisions(id);
        return json({ revisions });
      }),
    ),
  ),

  HttpRouter.add(
    "POST",
    "/api/admin/entries/:id/revisions/:revisionId/restore",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const revisionId = yield* getRouteParam("revisionId");
        const content = yield* ContentService;
        const entry = yield* content.restoreRevision(id, revisionId, user.id);
        return json({ entry });
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/globals/:slug",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const slug = yield* getRouteParam("slug");
        const content = yield* ContentService;
        const global = yield* content.getGlobal(slug);
        return json({ global });
      }),
    ),
  ),

  HttpRouter.add(
    "PUT",
    "/api/admin/globals/:slug",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const slug = yield* getRouteParam("slug");
        const body = yield* readJsonObject();
        const content = yield* ContentService;
        const global = yield* content.upsertGlobal(
          slug,
          readOptionalObject(body, "data") ?? body,
          user.id,
        );
        return json({ global });
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/media",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const params = yield* getSearchParams();
        const mediaService = yield* MediaService;
        const assets = yield* mediaService.list({
          search: params.get("search") ?? undefined,
          folder: params.get("folder") ?? undefined,
          limit: params.get("limit") ? Number(params.get("limit")) : undefined,
        });
        return json({ assets });
      }),
    ),
  ),

  HttpRouter.add(
    "POST",
    "/api/admin/media",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const webReq = yield* getWebRequest();
        const formData = yield* Effect.tryPromise({
          try: () => webReq.formData(),
          catch: () =>
            new ValidationError({
              message: "Expected multipart/form-data with a 'file' field.",
            }),
        });

        const fileEntry = formData.get("file");
        if (!isUploadedFile(fileEntry)) {
          return yield* new ValidationError({
            message: "Missing file upload in 'file' field.",
          });
        }

        const altEntry = formData.get("alt");
        const folderEntry = formData.get("folder");
        const alt = typeof altEntry === "string" ? altEntry : "";
        const folder = typeof folderEntry === "string" ? folderEntry : "library";

        const buffer = yield* Effect.promise(() => fileEntry.arrayBuffer());
        const mediaService = yield* MediaService;
        const asset = yield* mediaService.upload({
          filename:
            typeof fileEntry.name === "string" && fileEntry.name ? fileEntry.name : "upload",
          mimeType: fileEntry.type || "application/octet-stream",
          bytes: new Uint8Array(buffer),
          alt,
          folder,
          actorId: user.id,
        });
        return json({ asset }, 201);
      }),
    ),
  ),

  HttpRouter.add(
    "PATCH",
    "/api/admin/media/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const body = yield* readJsonObject();
        const mediaService = yield* MediaService;
        const asset = yield* mediaService.update(id, {
          alt: readOptionalString(body, "alt"),
          folder: readOptionalString(body, "folder"),
        });
        return json({ asset });
      }),
    ),
  ),

  HttpRouter.add(
    "DELETE",
    "/api/admin/media/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const mediaService = yield* MediaService;
        yield* mediaService.remove(id);
        return json({ deleted: true });
      }),
    ),
  ),

  HttpRouter.add(
    "GET",
    "/api/admin/api-keys",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const apiKeyService = yield* ApiKeyService;
        const keys = yield* apiKeyService.list();
        return json({ keys });
      }),
    ),
  ),

  HttpRouter.add(
    "POST",
    "/api/admin/api-keys",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const body = yield* readJsonObject();
        const apiKeyService = yield* ApiKeyService;
        const created = yield* apiKeyService.create({
          name: readOptionalString(body, "name") ?? "",
          scopes: readOptionalStringArray(body, "scopes"),
          actorId: user.id,
        });
        return json(created, 201);
      }),
    ),
  ),

  HttpRouter.add(
    "DELETE",
    "/api/admin/api-keys/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const apiKeyService = yield* ApiKeyService;
        yield* apiKeyService.revoke(id);
        return json({ revoked: true });
      }),
    ),
  ),
);
