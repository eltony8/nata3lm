import type { Db } from "@/server/db/client";
import { healthRepository } from "@/server/repositories/health.repository";

/** Readiness: resolves when the database answers a trivial query. */
export const checkDatabase = (db: Db) => healthRepository.ping(db);
