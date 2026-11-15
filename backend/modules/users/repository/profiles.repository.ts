import { and, asc, eq } from "drizzle-orm";
import { branches, studentProfiles, tracks, universities } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type StudentProfileRow = typeof studentProfiles.$inferSelect;

/** Student profiles and the active reference rows they point to. */
export const profilesRepository = {
  activeReferenceData(db: Executor) {
    return Promise.all([
      db.select().from(universities).where(eq(universities.active, true)).orderBy(asc(universities.nameAr)),
      db.select().from(branches).where(eq(branches.active, true)).orderBy(asc(branches.nameAr)),
      db.select().from(tracks).where(eq(tracks.active, true)).orderBy(asc(tracks.nameAr)),
    ]);
  },

  async findByUser(db: Executor, userId: string) {
    const [row] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, userId));
    return row ?? null;
  },

  /** True when the branch is active and belongs to the (active) university. */
  async isActiveBranchOf(db: Executor, branchId: string, universityId: string) {
    const [row] = await db
      .select({ id: branches.id })
      .from(branches)
      .innerJoin(universities, eq(universities.id, branches.universityId))
      .where(
        and(
          eq(branches.id, branchId),
          eq(branches.universityId, universityId),
          eq(branches.active, true),
          eq(universities.active, true),
        ),
      );
    return !!row;
  },

  async isActiveTrack(db: Executor, trackId: string) {
    const [row] = await db
      .select({ id: tracks.id })
      .from(tracks)
      .where(and(eq(tracks.id, trackId), eq(tracks.active, true)));
    return !!row;
  },

  async upsert(db: Executor, userId: string, fields: Omit<typeof studentProfiles.$inferInsert, "userId">) {
    await db
      .insert(studentProfiles)
      .values({ userId, ...fields })
      .onConflictDoUpdate({ target: studentProfiles.userId, set: fields });
  },
};
