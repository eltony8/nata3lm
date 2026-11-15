import { eq } from "drizzle-orm";
import { branches, tracks, universities } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type UniversityRow = typeof universities.$inferSelect;
export type BranchRow = typeof branches.$inferSelect;
export type TrackRow = typeof tracks.$inferSelect;

/** Universities, branches and tracks tables (catalog taxonomy). */
export const catalogAdminRepository = {
  async findUniversity(db: Executor, id: string) {
    const [row] = await db.select().from(universities).where(eq(universities.id, id));
    return row ?? null;
  },
  async insertUniversity(db: Executor, data: typeof universities.$inferInsert) {
    const [row] = await db.insert(universities).values(data).returning();
    return row;
  },
  async updateUniversity(db: Executor, id: string, data: Partial<typeof universities.$inferInsert>) {
    const [row] = await db.update(universities).set(data).where(eq(universities.id, id)).returning();
    return row;
  },

  async findBranch(db: Executor, id: string) {
    const [row] = await db.select().from(branches).where(eq(branches.id, id));
    return row ?? null;
  },
  async insertBranch(db: Executor, data: typeof branches.$inferInsert) {
    const [row] = await db.insert(branches).values(data).returning();
    return row;
  },
  async updateBranch(db: Executor, id: string, data: Partial<typeof branches.$inferInsert>) {
    const [row] = await db.update(branches).set(data).where(eq(branches.id, id)).returning();
    return row;
  },

  async findTrack(db: Executor, id: string) {
    const [row] = await db.select().from(tracks).where(eq(tracks.id, id));
    return row ?? null;
  },
  async insertTrack(db: Executor, data: typeof tracks.$inferInsert) {
    const [row] = await db.insert(tracks).values(data).returning();
    return row;
  },
  async updateTrack(db: Executor, id: string, data: Partial<typeof tracks.$inferInsert>) {
    const [row] = await db.update(tracks).set(data).where(eq(tracks.id, id)).returning();
    return row;
  },

  listAll(db: Executor) {
    return Promise.all([
      db.select().from(universities).orderBy(universities.nameAr),
      db.select().from(branches).orderBy(branches.nameAr),
      db.select().from(tracks).orderBy(tracks.nameAr),
    ]);
  },
};
