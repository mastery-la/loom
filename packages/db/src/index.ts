import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema.ts";

export function createDb(d1: D1Database) {
  return drizzle(d1);
}

export type LoomDatabase = ReturnType<typeof createDb>;
export * from "./schema.ts";
export { schema };
