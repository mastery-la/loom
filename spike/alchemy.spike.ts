import path from "node:path";

import { D1, providers, Worker } from "@alchemy.run/cloudflare";
import { localState, Stack } from "alchemy";
import { gen } from "effect/Effect";

export default Stack(
  "loom-blood-spike",
  {
    providers: providers(),
    state: localState(),
  },
  gen(function* () {
    const db = yield* D1.Database("SpikeDb");

    const worker = yield* Worker("LoomSpike", {
      main: path.resolve(import.meta.dirname, "dist/worker/worker.mjs"),
      bundle: false,
      assets: {
        directory: path.resolve(import.meta.dirname, "dist/public"),
        runWorkerFirst: false,
      },
      compatibility: {
        date: "2026-11-17",
      },
      env: {
        DB: db,
      },
    });

    return {
      url: worker.url,
      databaseId: db.databaseId,
    };
  }),
);
