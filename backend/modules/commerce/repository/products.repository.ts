import { and, asc, eq, inArray } from "drizzle-orm";
import { courses, installmentDates, lessons, productItems, products, units } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type ProductRow = typeof products.$inferSelect;
export type ProductItemRow = typeof productItems.$inferSelect;
export type ProductValues = Omit<typeof products.$inferInsert, "id">;

/** Products, what each grants (items) and their fixed installment dates. */
export const productsRepository = {
  async findById(db: Executor, id: string) {
    const [row] = await db.select().from(products).where(eq(products.id, id));
    return row ?? null;
  },

  itemsOf(db: Executor, productId: string) {
    return db.select().from(productItems).where(eq(productItems.productId, productId));
  },

  async datesOf(db: Executor, productId: string) {
    const rows = await db
      .select()
      .from(installmentDates)
      .where(eq(installmentDates.productId, productId))
      .orderBy(asc(installmentDates.seq));
    return rows.map((d) => d.dueDate);
  },

  async insert(db: Executor, values: ProductValues) {
    const [row] = await db.insert(products).values(values).returning({ id: products.id });
    return row.id;
  },

  async update(db: Executor, id: string, values: Partial<ProductValues>) {
    await db.update(products).set(values).where(eq(products.id, id));
  },

  /** Replaces what a product grants and its installment dates. */
  async replaceItemsAndDates(
    db: Executor,
    productId: string,
    items: { courseId: string; lessonId: string | null }[],
    dates: Date[],
  ) {
    await db.delete(productItems).where(eq(productItems.productId, productId));
    await db.delete(installmentDates).where(eq(installmentDates.productId, productId));
    if (items.length) await db.insert(productItems).values(items.map((i) => ({ productId, ...i })));
    if (dates.length)
      await db.insert(installmentDates).values(dates.map((dueDate, i) => ({ productId, seq: i + 1, dueDate })));
  },

  coursesByIds(db: Executor, ids: string[]) {
    return db.select({ id: courses.id, termEndsAt: courses.termEndsAt }).from(courses).where(inArray(courses.id, ids));
  },

  async courseOfLesson(db: Executor, lessonId: string) {
    const [row] = await db
      .select({ courseId: units.courseId })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(lessons.id, lessonId));
    return row?.courseId ?? null;
  },

  async activeProductIdsForCourse(db: Executor, courseId: string) {
    const rows = await db
      .select({ productId: productItems.productId })
      .from(productItems)
      .innerJoin(products, eq(products.id, productItems.productId))
      .where(and(eq(productItems.courseId, courseId), eq(products.active, true)));
    return [...new Set(rows.map((r) => r.productId))];
  },

  listAll(db: Executor) {
    return db.select().from(products).orderBy(asc(products.titleAr));
  },
};
