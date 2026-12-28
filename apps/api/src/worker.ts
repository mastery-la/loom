import { Context } from "effect";
import { HttpRouter } from "effect/http";

import { LoomEnv } from "./env.ts";
import { LoomHttpAppLayer } from "./layers.ts";

import type { LoomWorkerEnv } from "./env.ts";

// Built once at module scope per Effect 4 + Cloudflare Workers best practice
const app = HttpRouter.toWebHandler(LoomHttpAppLayer);

function resolveAllowedOrigin(request: Request, env: LoomWorkerEnv): string | null {
  const origin = request.headers.get("origin");
  if (!origin) {
    return null;
  }

  const allowed = new Set<string>([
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
    env.LOOM_STUDIO_URL,
    env.LOOM_WEB_URL,
    env.LOOM_API_URL,
    ...extraOrigins,
  ]) {
    if (!candidate) {
      continue;
    }
    try {
      allowed.add(new URL(candidate).origin);
    } catch {
      // ignore invalid URLs
    }
  }

  if (allowed.has(origin) || env.LOOM_ENV !== "production") {
    return origin;
  }
  return null;
}

function applyCorsHeaders(response: Response, origin: string | null): Response {
  if (!origin) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: LoomWorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const allowedOrigin = resolveAllowedOrigin(request, env);

    if (request.method === "OPTIONS") {
      return applyCorsHeaders(new Response(null, { status: 204 }), allowedOrigin);
    }

    const requestContext = Context.make(LoomEnv, { env, ctx });
    const response = await app.handler(request, requestContext);
    return applyCorsHeaders(response, allowedOrigin);
  },
};
