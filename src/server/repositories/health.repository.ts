import { sql } from "drizzle-orm";
import type { Executor } from "./types";

/** Database reachability for the health check. */
export const healthRepository = {
  async ping(db: Executor) {
    await db.execute(sql`select 1`);
  },
};
