import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, courses, installmentDates, lessons, productItems, products, units } from "@/server/db/schema";
import { assertCan, type Actor } from "@/server/permissions";
import { CommerceError } from "./commerce-errors.service";

/** Products (FR-060): what students buy. Admin-managed (commerce.manage). */

const halalas = z.coerce.number().int().min(0).max(100_000_00);

export const productInputSchema = z
  .object({
    type: z.enum(["term", "lifetime", "lesson", "bundle"]),
    titleAr: z.string().trim().min(2).max(160),
    titleEn: z.string().trim().min(2).max(160),
    priceHalalas: halalas,
    oldPriceHalalas: halalas.nullish(),
    installmentsAllowed: z.boolean().default(false),
    active: z.boolean().default(true),
    courseIds: z.array(z.string().uuid()).min(1).max(20),
    lessonId: z.string().uuid().nullish(),
    /** Up to 3 fixed installment dates (RULE-005), ISO strings. */
    installmentDates: z.array(z.coerce.date()).max(3).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.type === "bundle" && p.courseIds.length < 2)
      ctx.addIssue({ code: "custom", path: ["courseIds"], message: "a bundle needs 2+ courses" });
    if (p.type !== "bundle" && p.courseIds.length !== 1)
      ctx.addIssue({ code: "custom", path: ["courseIds"], message: "exactly one course" });
    if (p.type === "lesson" && !p.lessonId) ctx.addIssue({ code: "custom", path: ["lessonId"], message: "required" });
    if (p.type !== "lesson" && p.lessonId)
      ctx.addIssue({ code: "custom", path: ["lessonId"], message: "only for lesson products" });
    if (p.installmentsAllowed && p.installmentDates.length < 2)
      ctx.addIssue({ code: "custom", path: ["installmentDates"], message: "2 or 3 dates" });
    if (!p.installmentsAllowed && p.installmentDates.length)
      ctx.addIssue({ code: "custom", path: ["installmentDates"], message: "installments are off" });
    if (p.installmentsAllowed && p.type !== "term" && p.type !== "bundle")
      ctx.addIssue({ code: "custom", path: ["installmentsAllowed"], message: "term or bundle only" });
    if (p.oldPriceHalalas != null && p.oldPriceHalalas <= p.priceHalalas)
      ctx.addIssue({ code: "custom", path: ["oldPriceHalalas"], message: "must be above the price" });
  });

export async function saveProduct(db: Db, actor: Actor | null, input: unknown, productId?: string) {
  assertCan(actor, "commerce.manage");
  const data = productInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const found = await tx.select().from(courses).where(inArray(courses.id, data.courseIds));
    if (found.length !== new Set(data.courseIds).size) throw new CommerceError("invalid_items");
    if (data.type === "term" && found.some((c) => !c.termEndsAt)) throw new CommerceError("term_missing");
    if (data.lessonId) {
      const [l] = await tx
        .select({ courseId: units.courseId })
        .from(lessons)
        .innerJoin(units, eq(units.id, lessons.unitId))
        .where(eq(lessons.id, data.lessonId));
      if (!l || l.courseId !== data.courseIds[0]) throw new CommerceError("invalid_items");
    }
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
      [before] = await tx.select().from(products).where(eq(products.id, id));
      if (!before) throw new CommerceError("not_found");
      await tx.update(products).set(values).where(eq(products.id, id));
      await tx.delete(productItems).where(eq(productItems.productId, id));
      await tx.delete(installmentDates).where(eq(installmentDates.productId, id));
    } else {
      [{ id }] = await tx.insert(products).values(values).returning({ id: products.id });
    }
    await tx
      .insert(productItems)
      .values(data.courseIds.map((courseId) => ({ productId: id!, courseId, lessonId: data.lessonId ?? null })));
    const sorted = [...data.installmentDates].sort((a, b) => a.getTime() - b.getTime());
    if (sorted.length)
      await tx.insert(installmentDates).values(sorted.map((dueDate, i) => ({ productId: id!, seq: i + 1, dueDate })));
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: productId ? "product.update" : "product.create",
      entity: "products",
      entityId: id!,
      before,
      after: data,
    });
    return { id: id! };
  });
}

export type ProductWithItems = Awaited<ReturnType<typeof loadProduct>>;

export async function loadProduct(db: Db, productId: string) {
  const [product] = await db.select().from(products).where(eq(products.id, productId));
  if (!product) return null;
  const [items, dates] = await Promise.all([
    db.select().from(productItems).where(eq(productItems.productId, productId)),
    db
      .select()
      .from(installmentDates)
      .where(eq(installmentDates.productId, productId))
      .orderBy(asc(installmentDates.seq)),
  ]);
  return { ...product, items, installmentDates: dates.map((d) => d.dueDate) };
}

/** Active products that include a course: shown on the public course page (FR-027). */
export async function listProductsForCourse(db: Db, courseId: string) {
  const ids = (
    await db
      .select({ productId: productItems.productId })
      .from(productItems)
      .innerJoin(products, eq(products.id, productItems.productId))
      .where(and(eq(productItems.courseId, courseId), eq(products.active, true)))
  ).map((r) => r.productId);
  const unique = [...new Set(ids)];
  const out = [];
  for (const id of unique) {
    const p = await loadProduct(db, id);
    if (p) out.push(p);
  }
  return out.sort((a, b) => a.priceHalalas - b.priceHalalas);
}

export async function listProductsForAdmin(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  return db.select().from(products).orderBy(asc(products.titleAr));
}
