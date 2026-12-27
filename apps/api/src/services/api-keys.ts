import { apiKeys } from "@loom/db";
import { desc, eq, isNull } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";

import { NotFoundError, ValidationError } from "../errors.ts";
import { Database } from "./database.ts";

import type { LoomEnv } from "../env.ts";
import type { DatabaseError } from "../errors.ts";
import type { ApiKeySummary } from "@loom/schema";

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSecretKey(): { readonly raw: string; readonly prefix: string } {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const raw = `loom_live_${token}`;
  return { raw, prefix: raw.slice(0, 16) };
}

export class ApiKeyService extends Context.Service<
  ApiKeyService,
  {
    readonly list: () => Effect.Effect<Array<ApiKeySummary>, DatabaseError, LoomEnv>;
    readonly create: (input: {
      readonly name: string;
      readonly scopes?: ReadonlyArray<string>;
      readonly actorId?: string | null;
    }) => Effect.Effect<
      { readonly key: ApiKeySummary; readonly secret: string },
      ValidationError | DatabaseError,
      LoomEnv
    >;
    readonly revoke: (id: string) => Effect.Effect<void, NotFoundError | DatabaseError, LoomEnv>;
    readonly verify: (
      rawKey: string,
    ) => Effect.Effect<
      { readonly id: string; readonly scopes: ReadonlyArray<string> } | null,
      DatabaseError,
      LoomEnv
    >;
  }
>()("loom/api/services/ApiKeyService") {
  static readonly layer = Layer.effect(
    ApiKeyService,
    Effect.gen(function* () {
      const database = yield* Database;

      const list = Effect.fn("ApiKeyService.list")(function* () {
        const rows = yield* database.query("apiKeys.list", (db) =>
          db.select().from(apiKeys).orderBy(desc(apiKeys.createdAt)),
        );
        return rows.map((row) => ({
          id: row.id,
          name: row.name,
          keyPrefix: row.keyPrefix,
          scopes: row.scopes,
          lastUsedAt: row.lastUsedAt,
          expiresAt: row.expiresAt,
          createdAt: row.createdAt,
          revokedAt: row.revokedAt,
        }));
      });

      const create = Effect.fn("ApiKeyService.create")(function* (input: {
        readonly name: string;
        readonly scopes?: ReadonlyArray<string>;
        readonly actorId?: string | null;
      }) {
        const name = input.name.trim();
        if (!name) {
          return yield* new ValidationError({
            message: "API key name is required",
            fields: { name: "Enter a descriptive name for this API key" },
          });
        }

        const { raw, prefix } = generateSecretKey();
        const keyHash = yield* Effect.promise(() => sha256Hex(raw));
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const scopes =
          input.scopes && input.scopes.length > 0
            ? [...input.scopes]
            : ["read:published", "read:drafts"];

        yield* database.query("apiKeys.create", (db) =>
          db.insert(apiKeys).values({
            id,
            name,
            keyPrefix: prefix,
            keyHash,
            scopes,
            createdBy: input.actorId ?? null,
            createdAt: now,
          }),
        );

        return {
          key: {
            id,
            name,
            keyPrefix: prefix,
            scopes,
            lastUsedAt: null,
            expiresAt: null,
            createdAt: now,
            revokedAt: null,
          },
          secret: raw,
        };
      });

      const revoke = Effect.fn("ApiKeyService.revoke")(function* (id: string) {
        const existing = yield* database.query("apiKeys.find", (db) =>
          db.select().from(apiKeys).where(eq(apiKeys.id, id)).limit(1),
        );
        if (existing.length === 0) {
          return yield* new NotFoundError({
            resource: "apiKey",
            id,
            message: `API key ${id} not found`,
          });
        }
        const now = new Date().toISOString();
        yield* database.query("apiKeys.revoke", (db) =>
          db.update(apiKeys).set({ revokedAt: now }).where(eq(apiKeys.id, id)),
        );
      });

      const verify = Effect.fn("ApiKeyService.verify")(function* (rawKey: string) {
        const keyHash = yield* Effect.promise(() => sha256Hex(rawKey.trim()));
        const rows = yield* database.query("apiKeys.verify", (db) =>
          db.select().from(apiKeys).where(eq(apiKeys.keyHash, keyHash)).limit(1),
        );
        const match = rows[0];
        if (!match || match.revokedAt) {
          return null;
        }
        if (match.expiresAt && new Date(match.expiresAt).getTime() < Date.now()) {
          return null;
        }

        const now = new Date().toISOString();
        yield* database
          .query("apiKeys.touch", (db) =>
            db.update(apiKeys).set({ lastUsedAt: now }).where(eq(apiKeys.id, match.id)),
          )
          .pipe(Effect.ignore);

        return { id: match.id, scopes: match.scopes };
      });

      // Keep isNull referenced if extended for active-only queries
      void isNull;

      return ApiKeyService.of({ list, create, revoke, verify });
    }),
  );
}
