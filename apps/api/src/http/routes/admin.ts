import type { EntryStatus } from "@loom/schema";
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
  readJsonBody,
  withErrorBoundary,
} from "../helpers.ts";

const requireAdmin = Effect.fn("admin.requireAdmin")(function* () {
  const auth = yield* AuthService;
  const headers = yield* getWebHeaders();
  return yield* auth.requireUser(headers);
});

export const AdminRoutes = Layer.mergeAll(
  // Workspace dashboard overview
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

  // Seed starter content on demand (idempotent)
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

  // List entries in a collection
  HttpRouter.add(
    "GET",
    "/api/admin/collections/:collection/entries",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const collection = yield* getRouteParam("collection");
        const params = yield* getSearchParams();
        const statusParam = params.get("status");
        const status =
          statusParam === "draft" || statusParam === "published" || statusParam === "archived"
            ? (statusParam as EntryStatus)
            : undefined;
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

  // Create entry in a collection
  HttpRouter.add(
    "POST",
    "/api/admin/collections/:collection/entries",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const collection = yield* getRouteParam("collection");
        const body = yield* readJsonBody<{
          title?: string;
          slug?: string;
          status?: EntryStatus;
          data?: Record<string, unknown>;
        }>();

        const content = yield* ContentService;
        const entry = yield* content.createEntry({
          collection,
          title: body.title,
          slug: body.slug,
          status: body.status,
          data: body.data ?? {},
          actorId: user.id,
        });
        return json({ entry }, 201);
      }),
    ),
  ),

  // Get single entry by ID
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

  // Update entry by ID
  HttpRouter.add(
    "PATCH",
    "/api/admin/entries/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const body = yield* readJsonBody<{
          title?: string;
          slug?: string;
          status?: EntryStatus;
          data?: Record<string, unknown>;
        }>();
        const content = yield* ContentService;
        const entry = yield* content.updateEntry(id, {
          title: body.title,
          slug: body.slug,
          status: body.status,
          data: body.data,
          actorId: user.id,
        });
        return json({ entry });
      }),
    ),
  ),

  // Delete entry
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

  // List entry revisions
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

  // Restore entry revision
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

  // Get global document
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

  // Update global document
  HttpRouter.add(
    "PUT",
    "/api/admin/globals/:slug",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const slug = yield* getRouteParam("slug");
        const body = yield* readJsonBody<{ data?: Record<string, unknown> }>();
        const content = yield* ContentService;
        const global = yield* content.upsertGlobal(slug, body.data ?? body, user.id);
        return json({ global });
      }),
    ),
  ),

  // List media assets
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

  // Upload media asset (multipart/form-data)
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
        if (!fileEntry || typeof fileEntry === "string") {
          return yield* new ValidationError({
            message: "Missing file upload in 'file' field.",
          });
        }

        const alt = typeof formData.get("alt") === "string" ? (formData.get("alt") as string) : "";
        const folder =
          typeof formData.get("folder") === "string"
            ? (formData.get("folder") as string)
            : "library";

        const fileObj = fileEntry as unknown as {
          name?: string;
          type?: string;
          arrayBuffer: () => Promise<ArrayBuffer>;
        };
        const buffer = yield* Effect.promise(() => fileObj.arrayBuffer());
        const mediaService = yield* MediaService;
        const asset = yield* mediaService.upload({
          filename: fileObj.name || "upload",
          mimeType: fileObj.type || "application/octet-stream",
          bytes: new Uint8Array(buffer),
          alt,
          folder,
          actorId: user.id,
        });
        return json({ asset }, 201);
      }),
    ),
  ),

  // Update media metadata
  HttpRouter.add(
    "PATCH",
    "/api/admin/media/:id",
    withErrorBoundary(
      Effect.gen(function* () {
        yield* requireAdmin();
        const id = yield* getRouteParam("id");
        const body = yield* readJsonBody<{ alt?: string; folder?: string }>();
        const mediaService = yield* MediaService;
        const asset = yield* mediaService.update(id, {
          alt: body.alt,
          folder: body.folder,
        });
        return json({ asset });
      }),
    ),
  ),

  // Delete media asset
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

  // List API keys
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

  // Create API key
  HttpRouter.add(
    "POST",
    "/api/admin/api-keys",
    withErrorBoundary(
      Effect.gen(function* () {
        const user = yield* requireAdmin();
        const body = yield* readJsonBody<{ name?: string; scopes?: string[] }>();
        const apiKeyService = yield* ApiKeyService;
        const created = yield* apiKeyService.create({
          name: body.name ?? "",
          scopes: body.scopes,
          actorId: user.id,
        });
        return json(created, 201);
      }),
    ),
  ),

  // Revoke API key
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
