import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, branches, studentProfiles, tracks, universities } from "@/server/db/schema";
import { award } from "./loyalty.service";
import { ForbiddenError, type Actor } from "@/server/permissions";

/* ───────── Reference data (universities, branches, tracks) ───────── */

export type ReferenceData = Awaited<ReturnType<typeof getReferenceData>>;

/** Active universities with their branches, and active high-school tracks. Public data. */
export async function getReferenceData(db: Db) {
  const [unis, brs, trs] = await Promise.all([
    db.select().from(universities).where(eq(universities.active, true)).orderBy(asc(universities.nameAr)),
    db.select().from(branches).where(eq(branches.active, true)).orderBy(asc(branches.nameAr)),
    db.select().from(tracks).where(eq(tracks.active, true)).orderBy(asc(tracks.nameAr)),
  ]);
  return {
    universities: unis.map((u) => ({
      id: u.id,
      slug: u.slug,
      nameAr: u.nameAr,
      nameEn: u.nameEn,
      branches: brs
        .filter((b) => b.universityId === u.id)
        .map((b) => ({ id: b.id, slug: b.slug, nameAr: b.nameAr, nameEn: b.nameEn })),
    })),
    tracks: trs.map((t) => ({ id: t.id, slug: t.slug, nameAr: t.nameAr, nameEn: t.nameEn })),
  };
}

/* ───────── Student profile ───────── */

const uuid = z.string().uuid();

export const profileInputSchema = z.discriminatedUnion("stage", [
  z.object({
    stage: z.literal("university"),
    universityId: uuid,
    branchId: uuid,
    major: z.string().trim().min(2).max(80),
    level: z.coerce.number().int().min(1).max(8),
  }),
  z.object({
    stage: z.literal("high_school"),
    trackId: uuid,
    grade: z.coerce.number().int().min(10).max(12),
  }),
]);
export type ProfileInput = z.infer<typeof profileInputSchema>;

export type StudentProfile = typeof studentProfiles.$inferSelect;

export async function getProfile(db: Db, userId: string): Promise<StudentProfile | null> {
  const [row] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, userId));
  return row ?? null;
}

export class InvalidReferenceError extends Error {
  constructor(public readonly field: "branchId" | "universityId" | "trackId") {
    super(`Invalid ${field}`);
    this.name = "InvalidReferenceError";
  }
}

/** A student edits only their own profile. References are checked against active rows. */
export async function saveProfile(db: Db, actor: Actor | null, userId: string, input: unknown) {
  if (!actor || actor.id !== userId) throw new ForbiddenError("self");
  const data = profileInputSchema.parse(input);

  if (data.stage === "university") {
    const [branch] = await db
      .select({ id: branches.id })
      .from(branches)
      .innerJoin(universities, eq(universities.id, branches.universityId))
      .where(
        and(
          eq(branches.id, data.branchId),
          eq(branches.universityId, data.universityId),
          eq(branches.active, true),
          eq(universities.active, true),
        ),
      );
    if (!branch) throw new InvalidReferenceError("branchId");
  } else {
    const [track] = await db
      .select({ id: tracks.id })
      .from(tracks)
      .where(and(eq(tracks.id, data.trackId), eq(tracks.active, true)));
    if (!track) throw new InvalidReferenceError("trackId");
  }

  const row =
    data.stage === "university"
      ? {
          stage: data.stage,
          universityId: data.universityId,
          branchId: data.branchId,
          major: data.major,
          level: data.level,
          trackId: null,
          grade: null,
        }
      : {
          stage: data.stage,
          universityId: null,
          branchId: null,
          major: null,
          level: null,
          trackId: data.trackId,
          grade: data.grade,
        };

  await db.transaction(async (tx) => {
    const before = await tx.select().from(studentProfiles).where(eq(studentProfiles.userId, userId));
    if (!before.length) await award(tx, userId, "profile_completed", "profile");
    await tx
      .insert(studentProfiles)
      .values({ userId, ...row })
      .onConflictDoUpdate({ target: studentProfiles.userId, set: row });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "profile.save",
      entity: "student_profiles",
      entityId: userId,
      before: before[0] ?? null,
      after: row,
    });
  });
  return row;
}
