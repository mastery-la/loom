import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";

import { AuthService } from "../../services/auth.ts";
import { getWebHeaders, getWebRequest, json, withErrorBoundary } from "../helpers.ts";

export const AuthRoutes = Layer.mergeAll(
  HttpRouter.add(
    "*",
    "/api/auth/*",
    withErrorBoundary(
      Effect.gen(function* () {
        const auth = yield* AuthService;
        const webReq = yield* getWebRequest();
        const response = yield* auth.handleAuthRequest(webReq);
        return HttpServerResponse.fromWeb(response);
      }),
    ),
  ),
  HttpRouter.add(
    "GET",
    "/api/me",
    Effect.gen(function* () {
      const auth = yield* AuthService;
      const headers = yield* getWebHeaders();
      const user = yield* auth.getSession(headers);
      return json({ user });
    }),
  ),
);
