import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { files, installmentDues, orders, payments, products, users } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type PaymentRow = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;

/** Payments (receipts, codes, manual, gateway) against an order's installment dues. */
export const paymentsRepository = {
  /** A payment with its order and receipt file (null if any is missing). */
  async findWithReceipt(db: Executor, paymentId: string) {
    const [row] = await db
      .select({ payment: payments, order: orders, file: files })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .innerJoin(files, eq(files.id, payments.receiptFileId))
      .where(eq(payments.id, paymentId));
    return row ?? null;
  },

  async findByProviderRef(db: Executor, providerRef: string) {
    const [row] = await db.select({ id: payments.id }).from(payments).where(eq(payments.providerRef, providerRef));
    return row ?? null;
  },

  /** An unpaid due that belongs to the order, with its order. */
  async findOpenDue(db: Executor, dueId: string, orderId: string) {
    const [row] = await db
      .select({ due: installmentDues, order: orders })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .where(
        and(
          eq(installmentDues.id, dueId),
          eq(installmentDues.orderId, orderId),
          inArray(installmentDues.status, ["upcoming", "due", "overdue"]),
        ),
      );
    return row ?? null;
  },

  async insert(db: Executor, data: NewPayment) {
    const [row] = await db.insert(payments).values(data).returning({ id: payments.id });
    return row.id;
  },

  /** Locks the payment row until the transaction ends. */
  async findForUpdate(tx: Executor, id: string) {
    const [row] = await tx.select().from(payments).where(eq(payments.id, id)).for("update");
    return row ?? null;
  },

  async update(db: Executor, id: string, data: Partial<NewPayment>) {
    await db.update(payments).set(data).where(eq(payments.id, id));
  },

  async hasPendingForOrder(db: Executor, orderId: string) {
    const [row] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending_review")));
    return Boolean(row);
  },

  async hasPendingForDue(db: Executor, dueId: string) {
    const [row] = await db
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.installmentDueId, dueId), eq(payments.status, "pending_review")));
    return Boolean(row);
  },

  /** Admin inbox: payments in a status with the student, product and installment number. */
  listForReview(db: Executor, status: "pending_review" | "approved" | "rejected") {
    return db
      .select({
        id: payments.id,
        amount: payments.amount,
        provider: payments.provider,
        status: payments.status,
        createdAt: payments.createdAt,
        receiptFileId: payments.receiptFileId,
        rejectReason: payments.rejectReason,
        orderId: orders.id,
        plan: orders.plan,
        dueSeq: installmentDues.seq,
        userId: users.id,
        userName: users.name,
        userEmail: users.email,
        productTitleAr: products.titleAr,
        productTitleEn: products.titleEn,
      })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .innerJoin(users, eq(users.id, orders.userId))
      .innerJoin(products, eq(products.id, orders.productId))
      .leftJoin(installmentDues, eq(installmentDues.id, payments.installmentDueId))
      .where(eq(payments.status, status))
      .orderBy(status === "pending_review" ? asc(payments.createdAt) : desc(payments.createdAt))
      .limit(200);
  },
};
