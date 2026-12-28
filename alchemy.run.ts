import path from "node:path";

import { D1, Email, Images, providers, R2, state, Website, Worker } from "@alchemy.run/cloudflare";
import { localState, Stack, Stage } from "alchemy";
import { Redacted as ConfigRedacted, withDefault } from "effect/Config";
import { gen } from "effect/Effect";
import { make as makeRedacted } from "effect/Redacted";

/**
 * Loom — Single Stack Monorepo Infrastructure (Alchemy v2)
 *
 * One stack, one plan, one state file coordinating:
 * - Cloudflare D1 (with Drizzle v1 SQL migrations from `packages/db/migrations`)
 * - Cloudflare R2 (CMS media storage)
 * - Cloudflare Images (native Worker binding for edge transforms + local Sharp emulation)
 * - Cloudflare Email Service (`send_email` binding for Better Auth OTP emails)
 * - `apps/api`    — Effect-TS CMS backend Worker
 * - `apps/web`    — Starter TanStack Start public website
 * - `apps/studio` — TanStack Start CMS Admin Studio (proxies `/api/*` same-origin to `LoomApi`)
 *
 * Deploy straight to `*.workers.dev` by default, or set `LOOM_DOMAIN=yourdomain.com`
 * to bind `yourdomain.com`, `studio.yourdomain.com`, and `api.yourdomain.com`.
 */
const useRemoteState = process.env.LOOM_REMOTE_STATE === "true" || process.env.CI === "true";

function optionalEnv(name: string): string | undefined {
  const raw = process.env[name]?.trim();
  return raw && raw.length > 0 ? raw : undefined;
}

export default Stack(
  "loom",
  {
    providers: providers(),
    state: useRemoteState ? state() : localState(),
  },
  gen(function* () {
    const stage = yield* Stage;
    const isProd =
      stage === "prod" || stage === "production" || process.env.LOOM_ENV === "production";

    const customDomain = optionalEnv("LOOM_DOMAIN");
    const apiDomain = customDomain ? `api.${customDomain}` : undefined;
    const studioDomain = customDomain ? `studio.${customDomain}` : undefined;
    const webDomain = customDomain;

    // 1. Native Cloudflare storage, media, and email primitives
    const db = yield* D1.Database("LoomDb", {
      migrations: path.resolve(import.meta.dirname, "packages/db/migrations"),
    });

    const media = yield* R2.Bucket("LoomMedia");

    const fromEmail = optionalEnv("LOOM_FROM_EMAIL") ?? "auth@example.com";
    const email = yield* Email.SendEmail(
      "LoomEmail",
      optionalEnv("LOOM_FROM_EMAIL") ? { allowedSenderAddresses: [fromEmail] } : undefined,
    );

    const images = Images.Images("IMAGES");

    const authSecret = ConfigRedacted("BETTER_AUTH_SECRET").pipe(
      withDefault(makeRedacted("loom-dev-secret-change-me-in-production-32chars")),
    );

    // 2. Effect-TS CMS Backend API Worker (`apps/api`)
    const api = yield* Worker("LoomApi", {
      main: path.resolve(import.meta.dirname, "apps/api/src/worker.ts"),
      ...(apiDomain ? { domain: apiDomain } : null),
      compatibility: {
        date: "2026-11-17",
        flags: ["nodejs_compat"],
      },
      env: {
        DB: db,
        MEDIA: media,
        IMAGES: images,
        EMAIL: email,
        BETTER_AUTH_SECRET: authSecret,
        LOOM_FROM_EMAIL: fromEmail,
        LOOM_ADMIN_EMAILS: process.env.LOOM_ADMIN_EMAILS ?? "",
        LOOM_CF_IMAGES_HASH: process.env.LOOM_CF_IMAGES_HASH ?? "",
        LOOM_ALLOWED_ORIGINS: process.env.LOOM_ALLOWED_ORIGINS ?? "",
        LOOM_API_URL: apiDomain ? `https://${apiDomain}` : (optionalEnv("LOOM_API_URL") ?? ""),
        LOOM_STUDIO_URL: studioDomain
          ? `https://${studioDomain}`
          : (optionalEnv("LOOM_STUDIO_URL") ?? ""),
        LOOM_WEB_URL: webDomain ? `https://${webDomain}` : (optionalEnv("LOOM_WEB_URL") ?? ""),
        LOOM_ENV: isProd ? "production" : "development",
      },
    });

    const apiUrl = api.url.as<string>();

    // 3. Starter Public Website (`apps/web` — TanStack Start)
    const web = yield* Website.Vite("LoomWeb", {
      rootDir: path.resolve(import.meta.dirname, "apps/web"),
      ...(webDomain ? { domain: webDomain } : null),
      memo: {
        include: ["**/*", "../../packages/schema/src/**", "../../packages/client/src/**"],
        lockfile: true,
      },
      env: {
        API: api,
        LOOM_API_URL: apiUrl,
        VITE_LOOM_API_URL: apiUrl,
        VITE_LOOM_STUDIO_URL: studioDomain
          ? `https://${studioDomain}`
          : (optionalEnv("LOOM_STUDIO_URL") ?? ""),
      },
    });

    const webUrl = web.url.as<string>();

    // 4. Loom Studio Admin UI (`apps/studio` — TanStack Start)
    const studio = yield* Website.Vite("LoomStudio", {
      rootDir: path.resolve(import.meta.dirname, "apps/studio"),
      ...(studioDomain ? { domain: studioDomain } : null),
      memo: {
        include: [
          "**/*",
          "../../packages/schema/src/**",
          "../../packages/client/src/**",
          "../../packages/ui/src/**",
        ],
        lockfile: true,
      },
      env: {
        API: api,
        LOOM_API_URL: apiUrl,
        VITE_LOOM_API_URL: apiUrl,
        VITE_LOOM_WEB_URL: webUrl,
      },
    });

    return {
      apiUrl: api.url,
      studioUrl: studio.url,
      webUrl: web.url,
      databaseId: db.databaseId,
      mediaBucket: media.bucketName,
    };
  }),
);
