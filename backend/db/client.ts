import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/server/db/schema";

export type Db = ReturnType<typeof createDb>;

export function createDb(url: string) {
  const poolMax = process.env.DATABASE_POOL_MAX
    ? parseInt(process.env.DATABASE_POOL_MAX, 10)
    : process.env.NODE_ENV === "production"
      ? 30
      : 15;
  const idleTimeout = process.env.DATABASE_IDLE_TIMEOUT ? parseInt(process.env.DATABASE_IDLE_TIMEOUT, 10) : 20;
  const connectTimeout = process.env.DATABASE_CONNECT_TIMEOUT ? parseInt(process.env.DATABASE_CONNECT_TIMEOUT, 10) : 10;

  const sql = postgres(url, {
    max: poolMax,
    idle_timeout: idleTimeout,
    connect_timeout: connectTimeout,
    prepare: false,
  });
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
