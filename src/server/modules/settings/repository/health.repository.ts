import { sql } from "drizzle-orm";
import type { Executor } from "@/server/common/executor";

/** Database reachability for the health check. */
export const healthRepository = {
  async ping(db: Executor) {
    await db.execute(sql`select 1`);
  },
};
