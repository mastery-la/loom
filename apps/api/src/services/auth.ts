import { createDb, schema } from "@loom/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP } from "better-auth/plugins";
import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { ForbiddenError, UnauthorizedError } from "../errors.ts";
import { EmailService } from "./email.ts";

import type { LoomWorkerEnv } from "../env.ts";

export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: string;
  readonly image: string | null;
}

function parseAllowedEmails(raw: string | undefined): Set<string> | null {
  if (!raw || raw.trim() === "") {
    return null;
  }
  const list = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list) : null;
}

function buildTrustedOrigins(env: LoomWorkerEnv): (request?: Request) => Array<string> {
  const staticOrigins = new Set<string>([
    "http://localhost:*",
    "http://127.0.0.1:*",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
  ]);
  const extraOrigins = (env.LOOM_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const candidate of [
    env.LOOM_API_URL,
    env.LOOM_STUDIO_URL,
    env.LOOM_WEB_URL,
    ...extraOrigins,
  ]) {
    if (!candidate) {
      continue;
    }
    try {
      staticOrigins.add(new URL(candidate).origin);
    } catch {
      // ignore invalid URLs
    }
  }
  return (request?: Request) => {
    const origins = new Set(staticOrigins);
    const reqOrigin = request?.headers.get("origin");
    if (reqOrigin && env.LOOM_ENV !== "production") {
      origins.add(reqOrigin);
    }
    return [...origins];
  };
}

export class AuthService extends Context.Service<
  AuthService,
  {
    readonly handleAuthRequest: (request: Request) => Effect.Effect<Response, never, LoomEnv>;
    readonly getSession: (
      headers: Headers,
    ) => Effect.Effect<AuthenticatedUser | null, never, LoomEnv>;
    readonly requireUser: (
      headers: Headers,
    ) => Effect.Effect<AuthenticatedUser, UnauthorizedError | ForbiddenError, LoomEnv>;
  }
>()("loom/api/services/AuthService") {
  static readonly layer = Layer.effect(
    AuthService,
    Effect.gen(function* () {
      const emailService = yield* EmailService;

      const createInstance = (env: LoomWorkerEnv, ctx: ExecutionContext, requestUrl?: string) => {
        const db = createDb(env.DB);
        const allowedEmails = parseAllowedEmails(env.LOOM_ADMIN_EMAILS);
        const baseURL =
          (env.LOOM_API_URL && env.LOOM_API_URL.trim() !== "" ? env.LOOM_API_URL : undefined) ??
          (requestUrl ? new URL(requestUrl).origin : "http://localhost:8787");
        const isHttps = env.LOOM_ENV === "production" || baseURL.startsWith("https://");

        return betterAuth({
          appName: "Loom Studio",
          baseURL,
          basePath: "/api/auth",
          secret: env.BETTER_AUTH_SECRET || "loom-dev-secret-change-me-in-production-32chars",
          trustedOrigins: buildTrustedOrigins(env),
          database: drizzleAdapter(db, {
            provider: "sqlite",
            schema,
          }),
          user: {
            additionalFields: {
              role: {
                type: "string",
                required: false,
                defaultValue: "editor",
              },
            },
          },
          advanced: {
            useSecureCookies: isHttps,
            ipAddress: {
              ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"],
            },
            defaultCookieAttributes: {
              sameSite: "lax",
              secure: isHttps,
              httpOnly: true,
            },
          },
          plugins: [
            emailOTP({
              otpLength: 6,
              expiresIn: 600,
              allowedAttempts: 5,
              sendVerificationOTP: async ({ email, otp, type }) => {
                const normalized = email.trim().toLowerCase();
                if (allowedEmails && !allowedEmails.has(normalized)) {
                  throw new Error("This email address is not authorized to access Loom Studio.");
                }

                await Effect.runPromise(
                  emailService
                    .sendOtp({
                      email: normalized,
                      otp,
                      type,
                    })
                    .pipe(Effect.provideService(LoomEnv, { env, ctx })),
                );
              },
            }),
          ],
        });
      };

      const handleAuthRequest = Effect.fn("AuthService.handleAuthRequest")(function* (
        request: Request,
      ) {
        const { env, ctx } = yield* LoomEnv;
        const auth = createInstance(env, ctx, request.url);
        return yield* Effect.promise(() => auth.handler(request));
      });

      const getSession = Effect.fn("AuthService.getSession")(function* (headers: Headers) {
        const { env, ctx } = yield* LoomEnv;
        const auth = createInstance(env, ctx);
        const result = yield* Effect.tryPromise({
          try: () => auth.api.getSession({ headers }),
          catch: () => null,
        }).pipe(Effect.catch(() => Effect.succeed(null)));

        if (!result?.user) {
          return null;
        }

        const rawUser = result.user;
        const role =
          "role" in rawUser && typeof rawUser.role === "string" ? rawUser.role : "editor";

        return {
          id: rawUser.id,
          email: rawUser.email,
          name: rawUser.name,
          role,
          image: rawUser.image ?? null,
        } satisfies AuthenticatedUser;
      });

      const requireUser = Effect.fn("AuthService.requireUser")(function* (headers: Headers) {
        const { env } = yield* LoomEnv;
        const user = yield* getSession(headers);
        if (!user) {
          return yield* new UnauthorizedError({
            message: "Sign in to Loom Studio to perform this action.",
          });
        }
        const allowedEmails = parseAllowedEmails(env.LOOM_ADMIN_EMAILS);
        if (allowedEmails && !allowedEmails.has(user.email.toLowerCase())) {
          return yield* new ForbiddenError({
            message: "Your account does not have access to this Loom workspace.",
          });
        }
        return user;
      });

      return AuthService.of({
        handleAuthRequest,
        getSession,
        requireUser,
      });
    }),
  );
}
