import type { Db } from "@/server/db/client";
import { assertCan, type Actor } from "@/server/common/permissions";
import {
  productInputSchema,
  type ProductDto,
  type ProductWithItemsDto,
} from "@/server/modules/commerce/dto/products.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { productsRepository as repo } from "@/server/modules/commerce/repository/products.repository";
import type { Executor } from "@/server/common/executor";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";

/** Products (FR-060): what students buy. Admin-managed (commerce.manage). */

export { productInputSchema } from "@/server/modules/commerce/dto/products.dto";
export type ProductWithItems = ProductWithItemsDto | null;

export async function saveProduct(db: Db, actor: Actor | null, input: unknown, productId?: string) {
  assertCan(actor, "commerce.manage");
  const data = productInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const found = await repo.coursesByIds(tx, data.courseIds);
    if (found.length !== new Set(data.courseIds).size) throw new CommerceError("invalid_items");
    if (data.type === "term" && found.some((c) => !c.termEndsAt)) throw new CommerceError("term_missing");
    if (data.lessonId && (await repo.courseOfLesson(tx, data.lessonId)) !== data.courseIds[0])
      throw new CommerceError("invalid_items");
    const values = {
      type: data.type,
      titleAr: data.titleAr,
      titleEn: data.titleEn,
      priceHalalas: data.priceHalalas,
      oldPriceHalalas: data.oldPriceHalalas ?? null,
      installmentsAllowed: data.installmentsAllowed,
      active: data.active,
    };
    let id = productId;
    let before: unknown = null;
    if (id) {
      before = await repo.findById(tx, id);
      if (!before) throw new CommerceError("not_found");
      await repo.update(tx, id, values);
    } else {
      id = await repo.insert(tx, values);
    }
    const dates = [...data.installmentDates].sort((a, b) => a.getTime() - b.getTime());
    await repo.replaceItemsAndDates(
      tx,
      id,
      data.courseIds.map((courseId) => ({ courseId, lessonId: data.lessonId ?? null })),
      dates,
    );
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: productId ? "product.update" : "product.create",
      entity: "products",
      entityId: id,
      before,
      after: data,
    });
    return { id };
  });
}

/** A product with its items and installment dates; null if it doesn't exist. */
export async function loadProduct(db: Executor, productId: string): Promise<ProductWithItemsDto | null> {
  const product = await repo.findById(db, productId);
  if (!product) return null;
  const [items, installmentDates] = await Promise.all([repo.itemsOf(db, productId), repo.datesOf(db, productId)]);
  return { ...product, items, installmentDates };
}

/** Active products that include a course: shown on the public course page (FR-027). */
export async function listProductsForCourse(db: Db, courseId: string): Promise<ProductWithItemsDto[]> {
  const out: ProductWithItemsDto[] = [];
  for (const id of await repo.activeProductIdsForCourse(db, courseId)) {
    const p = await loadProduct(db, id);
    if (p) out.push(p);
  }
  return out.sort((a, b) => a.priceHalalas - b.priceHalalas);
}

export async function listProductsForAdmin(db: Db, actor: Actor | null): Promise<ProductDto[]> {
  assertCan(actor, "commerce.manage");
  return repo.listAll(db);
}
