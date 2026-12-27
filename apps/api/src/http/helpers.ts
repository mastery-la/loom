import { Effect, Predicate } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";

import { errorPayload, errorStatus, ValidationError } from "../errors.ts";

import type { LoomError } from "../errors.ts";

export function json(body: unknown, status = 200): HttpServerResponse.HttpServerResponse {
  return HttpServerResponse.jsonUnsafe(body, { status });
}

export function respondError(error: LoomError): HttpServerResponse.HttpServerResponse {
  return HttpServerResponse.jsonUnsafe(errorPayload(error), {
    status: errorStatus(error),
  });
}

export function withErrorBoundary<R>(
  effect: Effect.Effect<HttpServerResponse.HttpServerResponse, LoomError, R>,
): Effect.Effect<HttpServerResponse.HttpServerResponse, never, R> {
  return effect.pipe(Effect.catch((error) => Effect.succeed(respondError(error))));
}

export const getWebRequest = Effect.fn("http.getWebRequest")(function* () {
  const req = yield* HttpServerRequest.HttpServerRequest;
  return yield* HttpServerRequest.toWeb(req).pipe(
    Effect.mapError(
      () => new ValidationError({ message: "Unable to read incoming HTTP request." }),
    ),
  );
});

export const readJsonObject = Effect.fn("http.readJsonObject")(function* () {
  const webReq = yield* getWebRequest();
  return yield* Effect.tryPromise({
    try: async (): Promise<object> => {
      const parsed: unknown = await webReq.json();
      if (!Predicate.isObject(parsed) || Array.isArray(parsed)) {
        throw new Error("Request body must be a JSON object.");
      }
      return parsed;
    },
    catch: (cause) =>
      new ValidationError({
        message: cause instanceof Error ? cause.message : "Invalid JSON request body.",
      }),
  });
});

export function readOptionalString(obj: object, key: string): string | undefined {
  const val = new Map<string, unknown>(Object.entries(obj)).get(key);
  return typeof val === "string" ? val : undefined;
}

export function readOptionalStringArray(obj: object, key: string): Array<string> | undefined {
  const val = new Map<string, unknown>(Object.entries(obj)).get(key);
  if (!Array.isArray(val)) {
    return undefined;
  }
  return val.filter((item): item is string => typeof item === "string");
}

export function readOptionalObject(obj: object, key: string): object | undefined {
  const val = new Map<string, unknown>(Object.entries(obj)).get(key);
  if (!Predicate.isObject(val) || Array.isArray(val)) {
    return undefined;
  }
  return val;
}

export const getRouteParam = Effect.fn("http.getRouteParam")(function* (name: string) {
  const params = yield* HttpRouter.params;
  const value = params[name];
  if (!value) {
    return yield* new ValidationError({
      message: `Missing required route parameter "${name}"`,
    });
  }
  return decodeURIComponent(value);
});

export const getSearchParams = Effect.fn("http.getSearchParams")(function* () {
  const req = yield* HttpServerRequest.HttpServerRequest;
  const url = new URL(req.url, "http://loom.local");
  return url.searchParams;
});

export const getWebHeaders = Effect.fn("http.getWebHeaders")(function* () {
  const req = yield* HttpServerRequest.HttpServerRequest;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(key, value);
    }
  }
  return headers;
});

export const getBearerToken = Effect.fn("http.getBearerToken")(function* () {
  const headers = yield* getWebHeaders();
  const authHeader = headers.get("authorization");
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() ?? null;
});
