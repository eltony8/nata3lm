import type { Db } from "@/server/db/client";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  profileInputSchema,
  type ProfileFieldsDto,
  type ReferenceDataDto,
} from "@/server/modules/users/dto/profiles.dto";
import { profilesMapper } from "@/server/modules/users/mapper/profiles.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import {
  profilesRepository as repo,
  type StudentProfileRow,
} from "@/server/modules/users/repository/profiles.repository";
import { award } from "@/server/modules/loyalty/service/loyalty.service";

export { profileInputSchema, type ProfileInput } from "@/server/modules/users/dto/profiles.dto";
export type ReferenceData = ReferenceDataDto;
export type StudentProfile = StudentProfileRow;

/* ───────── Reference data (universities, branches, tracks) ───────── */

/** Active universities with their branches, and active high-school tracks. Public data. */
export async function getReferenceData(db: Db): Promise<ReferenceDataDto> {
  const [unis, brs, trs] = await repo.activeReferenceData(db);
  return profilesMapper.toReferenceData(unis, brs, trs);
}

/* ───────── Student profile ───────── */

export const getProfile = (db: Db, userId: string): Promise<StudentProfile | null> => repo.findByUser(db, userId);

export class InvalidReferenceError extends Error {
  constructor(public readonly field: "branchId" | "universityId" | "trackId") {
    super(`Invalid ${field}`);
    this.name = "InvalidReferenceError";
  }
}

/** A student edits only their own profile. References are checked against active rows. */
export async function saveProfile(
  db: Db,
  actor: Actor | null,
  userId: string,
  input: unknown,
): Promise<ProfileFieldsDto> {
  if (!actor || actor.id !== userId) throw new ForbiddenError("self");
  const data = profileInputSchema.parse(input);

  if (data.stage === "university") {
    if (!(await repo.isActiveBranchOf(db, data.branchId, data.universityId)))
      throw new InvalidReferenceError("branchId");
  } else if (!(await repo.isActiveTrack(db, data.trackId))) {
    throw new InvalidReferenceError("trackId");
  }

  const row = profilesMapper.toFields(data);
  await db.transaction(async (tx) => {
    const before = await repo.findByUser(tx, userId);
    if (!before) await award(tx, userId, "profile_completed", "profile");
    await repo.upsert(tx, userId, row);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "profile.save",
      entity: "student_profiles",
      entityId: userId,
      before: before ?? null,
      after: row,
    });
  });
  return row;
}
