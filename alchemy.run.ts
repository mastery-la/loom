import path from "node:path";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";

/**
 * Loom — Single Stack Monorepo Infrastructure (Alchemy v2)
 *
 * One stack, one plan, one state file coordinating:
 * - Cloudflare D1 (with Drizzle SQL migrations from `packages/db/migrations`)
 * - Cloudflare R2 (CMS media storage)
 * - Cloudflare Images (native Worker binding for edge transforms + local Sharp emulation)
 * - Cloudflare Email Service (`send_email` binding for Better Auth OTP emails)
 * - `apps/api`    — Effect-TS CMS backend Worker
 * - `apps/studio` — TanStack Start CMS Admin Studio
 * - `apps/web`    — Starter TanStack Start public website
 */
const useRemoteState =
  process.env.LOOM_REMOTE_STATE === "true" || process.env.CI === "true";

export default Alchemy.Stack(
  "loom",
  {
    providers: Cloudflare.providers(),
    state: useRemoteState ? Cloudflare.state() : Alchemy.localState(),
  },
  Effect.gen(function* () {
    const stage = yield* Alchemy.Stage;
    const isProd = stage === "prod" || stage === "production";

    // 1. Native Cloudflare storage, media, and email primitives
    const db = yield* Cloudflare.D1.Database("LoomDb", {
      migrations: path.resolve(import.meta.dirname, "packages/db/migrations"),
    });

    const media = yield* Cloudflare.R2.Bucket("LoomMedia");

    const fromEmail = process.env.LOOM_FROM_EMAIL || "auth@example.com";
    const email = yield* Cloudflare.Email.SendEmail("LoomEmail", {
      ...(process.env.LOOM_FROM_EMAIL
        ? { allowedSenderAddresses: [process.env.LOOM_FROM_EMAIL] }
        : {}),
    });

    const images = Cloudflare.Images.Images("IMAGES");

    const authSecret = Config.Redacted("BETTER_AUTH_SECRET").pipe(
      Config.withDefault(
        Redacted.make("loom-dev-secret-change-me-in-production-32chars"),
      ),
    );

    // 2. Effect-TS CMS Backend API Worker (`apps/api`)
    const api = yield* Cloudflare.Worker("LoomApi", {
      main: path.resolve(import.meta.dirname, "apps/api/src/worker.ts"),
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
        LOOM_ENV: isProd ? "production" : "development",
      },
    });

    const apiUrl = api.url.as<string>();

    // 3. Loom Studio Admin UI (`apps/studio` — TanStack Start)
    const studio = yield* Cloudflare.Website.Vite("LoomStudio", {
      rootDir: path.resolve(import.meta.dirname, "apps/studio"),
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
        LOOM_API_URL: apiUrl,
        VITE_LOOM_API_URL: apiUrl,
      },
    });

    const studioUrl = studio.url.as<string>();

    // 4. Starter Public Website (`apps/web` — TanStack Start)
    const web = yield* Cloudflare.Website.Vite("LoomWeb", {
      rootDir: path.resolve(import.meta.dirname, "apps/web"),
      memo: {
        include: [
          "**/*",
          "../../packages/schema/src/**",
          "../../packages/client/src/**",
        ],
        lockfile: true,
      },
      env: {
        LOOM_API_URL: apiUrl,
        VITE_LOOM_API_URL: apiUrl,
        VITE_LOOM_STUDIO_URL: studioUrl,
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
