import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/server/db/schema";

export type Db = ReturnType<typeof createDb>;

export function createDb(url: string) {
  const sql = postgres(url, { max: 10, prepare: false });
  return drizzle(sql, { schema });
}

const globalForDb = globalThis as unknown as { __db?: Db };

/** One pool per process (dev hot reload reuses it). Throws if DATABASE_URL is missing. */
export function db(): Db {
  if (!globalForDb.__db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForDb.__db = createDb(url);
  }
  return globalForDb.__db;
}
