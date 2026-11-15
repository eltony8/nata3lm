import { eq } from "drizzle-orm";
import { files } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type FileRow = typeof files.$inferSelect;

/** Uploaded files (metadata; the bytes are in the bucket). */
export const filesRepository = {
  async insert(db: Executor, data: typeof files.$inferInsert) {
    await db.insert(files).values(data);
  },

  async findById(db: Executor, id: string) {
    const [row] = await db.select().from(files).where(eq(files.id, id));
    return row ?? null;
  },

  async markUploaded(db: Executor, id: string) {
    await db.update(files).set({ uploaded: true }).where(eq(files.id, id));
  },
};
