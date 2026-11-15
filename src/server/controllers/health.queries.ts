import "server-only";
import { db } from "@/server/db/client";
import { checkDatabase as check } from "@/server/services/health.service";

/** Health check (route handler /api/health): can the app reach Postgres? */
export const checkDatabase = () => check(db());
