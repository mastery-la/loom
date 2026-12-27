---
name: loom-effect-service
description: Build composable Effect-TS 4 services and modular HttpRouter routes in apps/api using Drizzle v1, D1, R2, Images, and Email bindings.
---

# Adding an Effect-TS Service Brick to `apps/api`

Every backend capability in `apps/api` is a standalone Effect-TS 4 service (`Context.Service`) composed via `Layer` in `apps/api/src/layers.ts`.

## Service Template

```ts
import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { DatabaseError } from "../errors.ts";
import { Database } from "./database.ts";

export class WebhookService extends Context.Service<
  WebhookService,
  {
    readonly notify: (event: string) => Effect.Effect<void, DatabaseError, LoomEnv>;
  }
>()("loom/api/services/WebhookService") {
  static readonly layer = Layer.effect(
    WebhookService,
    Effect.gen(function* () {
      const database = yield* Database;

      const notify = Effect.fn("WebhookService.notify")(function* (event: string) {
        yield* Effect.logInfo(`Webhook event: ${event}`);
        void database;
      });

      return WebhookService.of({ notify });
    }),
  );
}
```

## Wiring Rules

1. **Errors**: Add any new failure as a `Schema.TaggedError` in `apps/api/src/errors.ts` and handle it in `errorStatus` and `errorPayload`.
2. **Routes**: Add a focused route file under `apps/api/src/http/routes/<name>.ts` using `HttpRouter.add(...)` wrapped with `withErrorBoundary(...)`.
3. **Layer assembly**: Merge the service layer into `DomainServicesLayer` (or `LoomServicesLayer`) and the route layer into `AllRoutesLayer` in `apps/api/src/layers.ts`. Always use `Layer.provideMerge(LoomServicesLayer)` so `HttpRouter.toWebHandler` leaves only `LoomEnv` in the per-request context.
4. **No cold-start I/O**: Never touch `env.DB` or `env.MEDIA` during Layer construction; always `yield* LoomEnv` inside request-scoped `Effect.fn` methods.
5. **Consult primary docs**: Read `node_modules/effect/AGENTS.md` for Effect 4.2 APIs.
