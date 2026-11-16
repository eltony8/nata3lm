import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditRepository } from "@/server/common/audit.repository";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { coursesRepository } from "@/server/modules/catalog/repository/courses.repository";
import { productsRepository as repo } from "@/server/modules/commerce/repository/products.repository";
import { CommerceError } from "./commerce-errors.service";

/**
 * Teacher packages (owner request 2026-11-16): a teacher can offer several of their own subjects
 * together at one price. The package is saved as an inactive `bundle` product; the admin reviews
 * the price and turns it on in Products. A teacher can only bundle subjects they teach.
 */

const money = z.coerce.number().int().min(100).max(100_000_00);

export const packageProposalInput = z
  .object({
    titleAr: z.string().trim().min(2).max(160),
    titleEn: z.string().trim().min(2).max(160),
    priceHalalas: money,
    courseIds: z.array(z.string().uuid()).min(2).max(20),
  })
  .refine((p) => new Set(p.courseIds).size === p.courseIds.length, { path: ["courseIds"], message: "duplicates" });

export type TeacherPackageDto = {
  id: string;
  titleAr: string;
  titleEn: string;
  priceHalalas: number;
  active: boolean;
  courseIds: string[];
};

/** The teacher proposes a package of two or more of their own subjects. */
export async function proposePackage(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "courses.create");
  const data = packageProposalInput.parse(input);
  return db.transaction(async (tx) => {
    const mine = new Set(await coursesRepository.courseIdsOfStaff(tx, actor.id));
    // Admins can bundle any subject; a teacher only the ones they teach.
    if (!can(actor, "commerce.manage") && data.courseIds.some((id) => !mine.has(id)))
      throw new ForbiddenError("courses.create");
    const found = await repo.coursesByIds(tx, data.courseIds);
    if (found.length !== data.courseIds.length) throw new CommerceError("invalid_items");
    const id = await repo.insert(tx, {
      type: "bundle",
      titleAr: data.titleAr,
      titleEn: data.titleEn,
      priceHalalas: data.priceHalalas,
      oldPriceHalalas: null,
      installmentsAllowed: false,
      active: false,
    });
    await repo.replaceItemsAndDates(
      tx,
      id,
      data.courseIds.map((courseId) => ({ courseId, lessonId: null })),
      [],
    );
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "product.package_proposed",
      entity: "products",
      entityId: id,
      after: data,
    });
    return { id };
  });
}

/** Bundles made only of the teacher's own subjects (inactive ones are still waiting for the admin). */
export async function listMyPackages(db: Db, actor: Actor | null): Promise<TeacherPackageDto[]> {
  assertCan(actor, "courses.create");
  const mine = new Set(await coursesRepository.courseIdsOfStaff(db, actor.id));
  const out: TeacherPackageDto[] = [];
  for (const p of await repo.listAll(db)) {
    if (p.type !== "bundle") continue;
    const items = await repo.itemsOf(db, p.id);
    if (items.length && items.every((i) => mine.has(i.courseId)))
      out.push({
        id: p.id,
        titleAr: p.titleAr,
        titleEn: p.titleEn,
        priceHalalas: p.priceHalalas,
        active: p.active,
        courseIds: items.map((i) => i.courseId),
      });
  }
  return out;
}
