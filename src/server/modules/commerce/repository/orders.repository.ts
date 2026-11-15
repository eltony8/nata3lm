import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import {
  files,
  installmentDues,
  ledgerEntries,
  marketerCodes,
  orders,
  payments,
  products,
  users,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type OrderRow = typeof orders.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

/** Orders (a purchase of a product, paid in full or in installments). */
export const ordersRepository = {
  async findWithProduct(db: Executor, orderId: string) {
    const [row] = await db
      .select({ order: orders, product: products })
      .from(orders)
      .innerJoin(products, eq(products.id, orders.productId))
      .where(eq(orders.id, orderId));
    return row ?? null;
  },

  async insert(db: Executor, data: NewOrder) {
    const [row] = await db.insert(orders).values(data).returning({ id: orders.id });
    return row.id;
  },

  async update(db: Executor, id: string, data: Partial<NewOrder>) {
    await db.update(orders).set(data).where(eq(orders.id, id));
  },

  /** Locks the order row until the transaction ends. */
  async findForUpdate(tx: Executor, id: string) {
    const [row] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    return row ?? null;
  },

  unpaidOrdersFor(db: Executor, userId: string, productId: string) {
    return db
      .select()
      .from(orders)
      .where(and(eq(orders.userId, userId), eq(orders.productId, productId), eq(orders.status, "pending_payment")));
  },

  async insertDues(
    db: Executor,
    rows: { orderId: string; seq: number; amount: number; dueAt: Date; status: "due" | "upcoming" }[],
  ) {
    const out = await db.insert(installmentDues).values(rows).returning({ id: installmentDues.id });
    return out.map((r) => r.id);
  },

  async waiveAllDues(db: Executor, orderId: string) {
    await db.update(installmentDues).set({ status: "waived" }).where(eq(installmentDues.orderId, orderId));
  },

  /** The earliest unpaid due of an order. */
  async nextUnpaidDue(db: Executor, orderId: string) {
    const [row] = await db
      .select()
      .from(installmentDues)
      .where(and(eq(installmentDues.orderId, orderId), inArray(installmentDues.status, ["upcoming", "due", "overdue"])))
      .orderBy(asc(installmentDues.seq))
      .limit(1);
    return row ?? null;
  },

  async markDuePaid(db: Executor, dueId: string, at: Date) {
    await db.update(installmentDues).set({ status: "paid", paidAt: at }).where(eq(installmentDues.id, dueId));
  },

  creditSpentOf(db: Executor, orderId: string) {
    return db
      .select()
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.orderId, orderId), eq(ledgerEntries.kind, "credit_spent")));
  },

  async findMarketerCode(db: Executor, id: string) {
    const [row] = await db.select().from(marketerCodes).where(eq(marketerCodes.id, id));
    return row ?? null;
  },

  async userExists(db: Executor, id: string) {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, id));
    return Boolean(row);
  },

  async findFile(db: Executor, id: string) {
    const [row] = await db.select().from(files).where(eq(files.id, id));
    return row ?? null;
  },

  /** The student's orders (not cancelled), newest first, with their product. */
  ordersOf(db: Executor, userId: string) {
    return db
      .select({ order: orders, product: products })
      .from(orders)
      .innerJoin(products, eq(products.id, orders.productId))
      .where(and(eq(orders.userId, userId), ne(orders.status, "cancelled")))
      .orderBy(desc(orders.createdAt));
  },

  duesOf(db: Executor, orderIds: string[]) {
    if (!orderIds.length) return Promise.resolve([]);
    return db
      .select()
      .from(installmentDues)
      .where(inArray(installmentDues.orderId, orderIds))
      .orderBy(asc(installmentDues.seq));
  },

  paymentsOf(db: Executor, orderIds: string[]) {
    if (!orderIds.length) return Promise.resolve([]);
    return db.select().from(payments).where(inArray(payments.orderId, orderIds)).orderBy(desc(payments.createdAt));
  },
};
