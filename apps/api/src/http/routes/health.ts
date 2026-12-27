import { loomConfig, serializeLoomConfig } from "@loom/schema";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";

import { json } from "../helpers.ts";

export const HealthRoutes = Layer.mergeAll(
  HttpRouter.add(
    "GET",
    "/health",
    Effect.succeed(
      json({
        status: "ok",
        service: "loom-api",
        timestamp: new Date().toISOString(),
      }),
    ),
  ),
  HttpRouter.add(
    "GET",
    "/api/schema",
    Effect.succeed(
      json({
        schema: serializeLoomConfig(loomConfig),
      }),
    ),
  ),
);
