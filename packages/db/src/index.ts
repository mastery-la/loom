import { drizzle } from "drizzle-orm/d1";

import {
  account,
  apiKeys,
  entries,
  entryRevisions,
  globals,
  media,
  session,
  user,
  verification,
} from "./schema.ts";

export const schema = {
  user,
  session,
  account,
  verification,
  entries,
  entryRevisions,
  globals,
  media,
  apiKeys,
};

export function createDb(d1: D1Database) {
  return drizzle(d1);
}

export type LoomDatabase = ReturnType<typeof createDb>;
export * from "./schema.ts";
