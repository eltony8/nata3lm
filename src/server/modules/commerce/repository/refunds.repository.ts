import { and, asc, eq, inArray } from "drizzle-orm";
import {
  enrollments,
  installmentDues,
  lessonProgress,
  lessons,
  orders,
  payments,
  productItems,
  refundRequests,
  units,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type RefundRequestRow = typeof refundRequests.$inferSelect;
export type RefundStatus = RefundRequestRow["status"];

/** Refund requests and the order data a refund changes. */
export const refundsRepository = {
  async findOrder(db: Executor, orderId: string) {
    const [row] = await db.select().from(orders).where(eq(orders.id, orderId));
    return row ?? null;
  },

  itemsOfProduct(db: Executor, productId: string) {
    return db.select().from(productItems).where(eq(productItems.productId, productId));
  },

  async lessonIdsOfCourse(db: Executor, courseId: string) {
    const rows = await db
      .select({ id: lessons.id })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(units.courseId, courseId));
    return rows.map((r) => r.id);
  },

  progressOf(db: Executor, userId: string, lessonIds: string[]) {
    if (!lessonIds.length) return Promise.resolve([]);
    return db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), inArray(lessonProgress.lessonId, lessonIds)));
  },

  /** Approved payments of an order, oldest review first. */
  approvedPayments(db: Executor, orderId: string) {
    return db
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "approved")))
      .orderBy(asc(payments.reviewedAt));
  },

  async hasPendingRequest(db: Executor, orderId: string) {
    const [row] = await db
      .select({ id: refundRequests.id })
      .from(refundRequests)
      .where(and(eq(refundRequests.orderId, orderId), eq(refundRequests.status, "pending")));
    return Boolean(row);
  },

  async insertRequest(db: Executor, data: typeof refundRequests.$inferInsert) {
    const [row] = await db.insert(refundRequests).values(data).returning({ id: refundRequests.id });
    return row.id;
  },

  /** Locks the request row until the transaction ends. */
  async findRequestForUpdate(tx: Executor, id: string) {
    const [row] = await tx.select().from(refundRequests).where(eq(refundRequests.id, id)).for("update");
    return row ?? null;
  },

  async updateRequest(db: Executor, id: string, data: Partial<typeof refundRequests.$inferInsert>) {
    await db.update(refundRequests).set(data).where(eq(refundRequests.id, id));
  },

  /** Approved refund: payments and order refunded, open enrollments refunded, unpaid dues waived. */
  async markOrderRefunded(tx: Executor, orderId: string) {
    await tx
      .update(payments)
      .set({ status: "refunded" })
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "approved")));
    await tx.update(orders).set({ status: "refunded" }).where(eq(orders.id, orderId));
    await tx
      .update(enrollments)
      .set({ status: "refunded" })
      .where(and(eq(enrollments.orderId, orderId), inArray(enrollments.status, ["active", "locked"])));
    await tx
      .update(installmentDues)
      .set({ status: "waived" })
      .where(
        and(eq(installmentDues.orderId, orderId), inArray(installmentDues.status, ["upcoming", "due", "overdue"])),
      );
  },

  listRequests(db: Executor, status: RefundStatus) {
    return db
      .select()
      .from(refundRequests)
      .where(eq(refundRequests.status, status))
      .orderBy(asc(refundRequests.createdAt));
  },
};
