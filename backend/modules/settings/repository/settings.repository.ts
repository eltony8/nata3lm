import { eq, inArray } from "drizzle-orm";
import { settings } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

/** The settings table: one JSON value per key. */
export const settingsRepository = {
  async findValue(db: Executor, key: string): Promise<unknown> {
    const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
    return row?.value;
  },

  findMany(db: Executor, keys: string[]) {
    return db.select({ key: settings.key, value: settings.value }).from(settings).where(inArray(settings.key, keys));
  },

  async upsert(db: Executor, key: string, value: unknown, updatedBy: string) {
    await db
      .insert(settings)
      .values({ key, value, updatedBy })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedBy, updatedAt: new Date() } });
  },

  async delete(db: Executor, key: string) {
    await db.delete(settings).where(eq(settings.key, key));
  },
};
