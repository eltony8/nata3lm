import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, branches, tracks, universities } from "@/server/db/schema";
import { assertCan, type Actor } from "@/server/permissions";

/** Universities, branches and high-school tracks. Admin only (catalog.manage). Rows are deactivated, never deleted. */

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "kebab-case latin")
  .min(2)
  .max(80);

const names = { nameAr: z.string().trim().min(2).max(120), nameEn: z.string().trim().min(2).max(120) };
const universityInput = z.object({ slug: slugSchema, ...names, active: z.boolean().default(true) });
const branchInput = z.object({
  universityId: z.string().uuid(),
  slug: slugSchema,
  ...names,
  active: z.boolean().default(true),
});
const trackInput = universityInput;

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
async function audit(
  tx: Tx,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string,
  before: unknown,
  after: unknown,
) {
  await tx.insert(auditLog).values({ actorId: actor.id, action, entity, entityId, before, after });
}

export async function upsertUniversity(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = universityInput.parse(input);
  return db.transaction(async (tx) => {
    if (id) {
      const [before] = await tx.select().from(universities).where(eq(universities.id, id));
      if (!before) throw new Error("University not found");
      const [row] = await tx.update(universities).set(data).where(eq(universities.id, id)).returning();
      await audit(tx, actor, "catalog.university.update", "universities", id, before, row);
      return row;
    }
    const [row] = await tx.insert(universities).values(data).returning();
    await audit(tx, actor, "catalog.university.create", "universities", row.id, null, row);
    return row;
  });
}

export async function upsertBranch(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = branchInput.parse(input);
  return db.transaction(async (tx) => {
    const [uni] = await tx
      .select({ id: universities.id })
      .from(universities)
      .where(eq(universities.id, data.universityId));
    if (!uni) throw new Error("University not found");
    if (id) {
      const [before] = await tx.select().from(branches).where(eq(branches.id, id));
      if (!before) throw new Error("Branch not found");
      const [row] = await tx.update(branches).set(data).where(eq(branches.id, id)).returning();
      await audit(tx, actor, "catalog.branch.update", "branches", id, before, row);
      return row;
    }
    const [row] = await tx.insert(branches).values(data).returning();
    await audit(tx, actor, "catalog.branch.create", "branches", row.id, null, row);
    return row;
  });
}

export async function upsertTrack(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = trackInput.parse(input);
  return db.transaction(async (tx) => {
    if (id) {
      const [before] = await tx.select().from(tracks).where(eq(tracks.id, id));
      if (!before) throw new Error("Track not found");
      const [row] = await tx.update(tracks).set(data).where(eq(tracks.id, id)).returning();
      await audit(tx, actor, "catalog.track.update", "tracks", id, before, row);
      return row;
    }
    const [row] = await tx.insert(tracks).values(data).returning();
    await audit(tx, actor, "catalog.track.create", "tracks", row.id, null, row);
    return row;
  });
}

/** Everything, active or not, for the admin catalog screen. */
export async function listCatalogForAdmin(db: Db, actor: Actor | null) {
  assertCan(actor, "catalog.manage");
  const [unis, brs, trs] = await Promise.all([
    db.select().from(universities).orderBy(universities.nameAr),
    db.select().from(branches).orderBy(branches.nameAr),
    db.select().from(tracks).orderBy(tracks.nameAr),
  ]);
  return {
    universities: unis.map((u) => ({ ...u, branches: brs.filter((b) => b.universityId === u.id) })),
    tracks: trs,
  };
}
