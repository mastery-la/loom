import { createDb } from "@loom/db";
import { Context, Effect, Layer } from "effect";

import { LoomEnv } from "../env.ts";
import { DatabaseError } from "../errors.ts";

import type { LoomDatabase } from "@loom/db";

export class Database extends Context.Service<
  Database,
  {
    readonly getClient: () => Effect.Effect<LoomDatabase, never, LoomEnv>;
    readonly query: <A>(
      operation: string,
      fn: (db: LoomDatabase) => Promise<A>,
    ) => Effect.Effect<A, DatabaseError, LoomEnv>;
  }
>()("loom/api/services/Database") {
  static readonly layer = Layer.succeed(
    Database,
    Database.of({
      getClient: Effect.fn("Database.getClient")(function* () {
        const { env } = yield* LoomEnv;
        return createDb(env.DB);
      }),
      query: Effect.fn("Database.query")(function* <A>(
        operation: string,
        fn: (db: LoomDatabase) => Promise<A>,
      ) {
        const { env } = yield* LoomEnv;
        const db = createDb(env.DB);
        return yield* Effect.tryPromise({
          try: () => fn(db),
          catch: (cause) =>
            new DatabaseError({
              operation,
              message: cause instanceof Error ? cause.message : `Database ${operation} failed`,
              cause,
            }),
        });
      }),
    }),
  );
}
