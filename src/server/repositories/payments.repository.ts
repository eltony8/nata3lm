import { and, eq, inArray } from "drizzle-orm";
import { files, installmentDues, orders, payments } from "@/server/entities";
import type { Executor } from "./types";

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
};
