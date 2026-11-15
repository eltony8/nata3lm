import { and, asc, eq, inArray, isNull, lte } from "drizzle-orm";
import { enrollments, installmentDues, orders, products, users } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type DueRow = typeof installmentDues.$inferSelect;
export type DueStatus = DueRow["status"];

const OPEN: DueStatus[] = ["upcoming", "due", "overdue"];

/** Installment dues of orders, and the enrollment locks that follow them. */
export const installmentsRepository = {
  /** Locks the due row until the transaction ends. */
  async findForUpdate(tx: Executor, dueId: string) {
    const [row] = await tx.select().from(installmentDues).where(eq(installmentDues.id, dueId)).for("update");
    return row ?? null;
  },

  async update(db: Executor, dueId: string, data: Partial<typeof installmentDues.$inferInsert>) {
    await db.update(installmentDues).set(data).where(eq(installmentDues.id, dueId));
  },

  async hasOpenDues(db: Executor, orderId: string) {
    const [row] = await db
      .select({ id: installmentDues.id })
      .from(installmentDues)
      .where(and(eq(installmentDues.orderId, orderId), inArray(installmentDues.status, OPEN)))
      .limit(1);
    return Boolean(row);
  },

  async markOrderPaid(db: Executor, orderId: string) {
    await db.update(orders).set({ status: "paid" }).where(eq(orders.id, orderId));
  },

  /** Admin list with the student and product. */
  listWithStudent(db: Executor, statuses: DueStatus[]) {
    return db
      .select({
        dueId: installmentDues.id,
        seq: installmentDues.seq,
        amount: installmentDues.amount,
        dueAt: installmentDues.dueAt,
        status: installmentDues.status,
        orderId: orders.id,
        userId: users.id,
        userName: users.name,
        userEmail: users.email,
        productTitleAr: products.titleAr,
        productTitleEn: products.titleEn,
      })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .innerJoin(users, eq(users.id, orders.userId))
      .innerJoin(products, eq(products.id, orders.productId))
      .where(inArray(installmentDues.status, statuses))
      .orderBy(asc(installmentDues.dueAt))
      .limit(500);
  },

  /* ───── Daily job ───── */

  /** Upcoming dues of orders still being paid, due by `before`, not yet reminded at this step. */
  toRemind(db: Executor, step: "3d" | "1d", before: Date) {
    const column = step === "3d" ? installmentDues.reminded3dAt : installmentDues.reminded1dAt;
    return db
      .select({ due: installmentDues, user: users, product: products })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .innerJoin(users, eq(users.id, orders.userId))
      .innerJoin(products, eq(products.id, orders.productId))
      .where(
        and(
          eq(installmentDues.status, "upcoming"),
          eq(orders.status, "partially_paid"),
          isNull(column),
          lte(installmentDues.dueAt, before),
        ),
      );
  },

  /** Marks the reminder sent; false if another run already did (claim before sending). */
  async claimReminder(db: Executor, dueId: string, step: "3d" | "1d", now: Date) {
    const column = step === "3d" ? installmentDues.reminded3dAt : installmentDues.reminded1dAt;
    const rows = await db
      .update(installmentDues)
      .set(step === "3d" ? { reminded3dAt: now } : { reminded1dAt: now })
      .where(and(eq(installmentDues.id, dueId), isNull(column)))
      .returning({ id: installmentDues.id });
    return rows.length > 0;
  },

  async markDue(db: Executor, now: Date) {
    const rows = await db
      .update(installmentDues)
      .set({ status: "due" })
      .where(and(eq(installmentDues.status, "upcoming"), lte(installmentDues.dueAt, now)))
      .returning({ id: installmentDues.id });
    return rows.length;
  },

  /** Dues past their date + grace on orders still being paid. */
  async pastGrace(db: Executor, cutoff: Date) {
    const rows = await db
      .select({ due: installmentDues })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .where(
        and(
          eq(installmentDues.status, "due"),
          inArray(orders.status, ["partially_paid", "pending_payment"]),
          lte(installmentDues.dueAt, cutoff),
        ),
      );
    return rows.map((r) => r.due);
  },

  /** due → overdue; false if the due is no longer `due` (another run took it). */
  async claimOverdue(tx: Executor, dueId: string) {
    const rows = await tx
      .update(installmentDues)
      .set({ status: "overdue" })
      .where(and(eq(installmentDues.id, dueId), eq(installmentDues.status, "due")))
      .returning({ id: installmentDues.id });
    return rows.length > 0;
  },

  /** Locks the order's active enrollments; returns their ids. */
  async lockOrderEnrollments(tx: Executor, orderId: string, reason: string) {
    const rows = await tx
      .update(enrollments)
      .set({ status: "locked", lockReason: reason })
      .where(and(eq(enrollments.orderId, orderId), eq(enrollments.status, "active")))
      .returning({ id: enrollments.id });
    return rows.map((r) => r.id);
  },

  /** Active enrollments past their end date → expired; returns their ids. */
  async expireEnrollments(db: Executor, now: Date) {
    const rows = await db
      .update(enrollments)
      .set({ status: "expired" })
      .where(and(eq(enrollments.status, "active"), lte(enrollments.endsAt, now)))
      .returning({ id: enrollments.id });
    return rows.map((r) => r.id);
  },
};
