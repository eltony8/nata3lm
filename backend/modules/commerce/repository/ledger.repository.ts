import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { courseStaff, ledgerEntries, ledgerKinds, payouts, productItems } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type LedgerKind = (typeof ledgerKinds)[number];
export type LedgerEntryRow = typeof ledgerEntries.$inferSelect;
export type NewLedgerEntry = typeof ledgerEntries.$inferInsert;

/** Money owed to people: append-only signed entries (nothing here updates or deletes a row). */
export const ledgerRepository = {
  async sum(db: Executor, userId: string, kinds?: LedgerKind[]) {
    const [row] = await db
      .select({ total: sql<number>`coalesce(sum(${ledgerEntries.amount}), 0)::int` })
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.beneficiaryId, userId), kinds ? inArray(ledgerEntries.kind, kinds) : undefined));
    return Number(row?.total ?? 0);
  },

  async hasEntriesForPayment(db: Executor, paymentId: string) {
    const [row] = await db
      .select({ id: ledgerEntries.id })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.paymentId, paymentId))
      .limit(1);
    return Boolean(row);
  },

  async courseIdsOfProduct(db: Executor, productId: string) {
    const rows = await db
      .select({ courseId: productItems.courseId })
      .from(productItems)
      .where(eq(productItems.productId, productId));
    return [...new Set(rows.map((i) => i.courseId))];
  },

  teachersOf(db: Executor, courseIds: string[]) {
    if (!courseIds.length) return Promise.resolve([]);
    return db
      .select({
        courseId: courseStaff.courseId,
        userId: courseStaff.userId,
        revenueShareBps: courseStaff.revenueShareBps,
      })
      .from(courseStaff)
      .where(and(inArray(courseStaff.courseId, courseIds), eq(courseStaff.role, "teacher")));
  },

  async insertMany(db: Executor, rows: NewLedgerEntry[]) {
    if (rows.length) await db.insert(ledgerEntries).values(rows);
  },

  entriesOfOrder(db: Executor, orderId: string) {
    return db.select().from(ledgerEntries).where(eq(ledgerEntries.orderId, orderId));
  },

  /** The student's wallet history: credit kinds only, newest first. */
  creditEntriesOf(db: Executor, userId: string, kinds: LedgerKind[], limit: number) {
    return db
      .select()
      .from(ledgerEntries)
      .where(and(eq(ledgerEntries.beneficiaryId, userId), inArray(ledgerEntries.kind, kinds)))
      .orderBy(desc(ledgerEntries.createdAt))
      .limit(limit);
  },

  entriesOf(db: Executor, userId: string, limit: number) {
    return db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.beneficiaryId, userId))
      .orderBy(desc(ledgerEntries.createdAt))
      .limit(limit);
  },

  /** Serializes payouts for one beneficiary until the transaction ends. */
  async lockBeneficiary(tx: Executor, userId: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
  },

  async insertPayout(db: Executor, data: typeof payouts.$inferInsert) {
    const [row] = await db.insert(payouts).values(data).returning({ id: payouts.id });
    return row.id;
  },
};
