import type { Db } from "@/server/db/client";
import { assertCan, type Actor } from "@/server/common/permissions";
import { branchInput, trackInput, universityInput } from "@/server/modules/catalog/dto/catalog-admin.dto";
import { catalogAdminMapper, type CatalogAdminDto } from "@/server/modules/catalog/mapper/catalog-admin.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { catalogAdminRepository as repo } from "@/server/modules/catalog/repository/catalog-admin.repository";

/** Universities, branches and high-school tracks. Admin only (catalog.manage). Rows are deactivated, never deleted. */

export { slugSchema } from "@/server/modules/catalog/dto/catalog-admin.dto";

const audit = (action: string, entity: string, entityId: string, before: unknown, after: unknown) => ({
  action,
  entity,
  entityId,
  before,
  after,
});

export async function upsertUniversity(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = universityInput.parse(input);
  return db.transaction(async (tx) => {
    if (id) {
      const before = await repo.findUniversity(tx, id);
      if (!before) throw new Error("University not found");
      const row = await repo.updateUniversity(tx, id, data);
      await auditRepository.insert(tx, {
        actorId: actor.id,
        ...audit("catalog.university.update", "universities", id, before, row),
      });
      return row;
    }
    const row = await repo.insertUniversity(tx, data);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      ...audit("catalog.university.create", "universities", row.id, null, row),
    });
    return row;
  });
}

export async function upsertBranch(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = branchInput.parse(input);
  return db.transaction(async (tx) => {
    if (!(await repo.findUniversity(tx, data.universityId))) throw new Error("University not found");
    if (id) {
      const before = await repo.findBranch(tx, id);
      if (!before) throw new Error("Branch not found");
      const row = await repo.updateBranch(tx, id, data);
      await auditRepository.insert(tx, {
        actorId: actor.id,
        ...audit("catalog.branch.update", "branches", id, before, row),
      });
      return row;
    }
    const row = await repo.insertBranch(tx, data);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      ...audit("catalog.branch.create", "branches", row.id, null, row),
    });
    return row;
  });
}

export async function upsertTrack(db: Db, actor: Actor | null, input: unknown, id?: string) {
  assertCan(actor, "catalog.manage");
  const data = trackInput.parse(input);
  return db.transaction(async (tx) => {
    if (id) {
      const before = await repo.findTrack(tx, id);
      if (!before) throw new Error("Track not found");
      const row = await repo.updateTrack(tx, id, data);
      await auditRepository.insert(tx, {
        actorId: actor.id,
        ...audit("catalog.track.update", "tracks", id, before, row),
      });
      return row;
    }
    const row = await repo.insertTrack(tx, data);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      ...audit("catalog.track.create", "tracks", row.id, null, row),
    });
    return row;
  });
}

/** Everything, active or not, for the admin catalog screen. */
export async function listCatalogForAdmin(db: Db, actor: Actor | null): Promise<CatalogAdminDto> {
  assertCan(actor, "catalog.manage");
  const [unis, brs, trs] = await repo.listAll(db);
  return catalogAdminMapper.toCatalog(unis, brs, trs);
}
