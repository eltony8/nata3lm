import { and, count, desc, eq, gt, inArray, ne, sql } from "drizzle-orm";
import {
  attributions,
  couponRedemptions,
  coupons,
  marketerCodes,
  orders,
  referralCodes,
  userRoles,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type CouponRow = typeof coupons.$inferSelect;
export type CouponValues = Omit<typeof coupons.$inferInsert, "id">;
export type MarketerCodeRow = typeof marketerCodes.$inferSelect;
export type MarketerCodeValues = Omit<typeof marketerCodes.$inferInsert, "id">;

/** Coupons, referral codes, marketer codes and marketer attributions. */
export const discountsRepository = {
  /* ───── Coupons ───── */

  async insertCoupon(db: Executor, values: CouponValues) {
    const [row] = await db.insert(coupons).values(values).returning();
    return row;
  },

  async updateCoupon(db: Executor, id: string, values: Partial<CouponValues>) {
    const [row] = await db.update(coupons).set(values).where(eq(coupons.id, id)).returning();
    return row;
  },

  listCoupons(db: Executor) {
    return db.select().from(coupons).orderBy(desc(coupons.createdAt));
  },

  /** With `lock`, takes a row lock until the transaction ends (INV-6). */
  async findCouponByCode(db: Executor, code: string, lock = false) {
    const query = db.select().from(coupons).where(eq(coupons.code, code));
    const [row] = lock ? await query.for("update") : await query;
    return row ?? null;
  },

  async countRedemptions(db: Executor, couponId: string, userId: string) {
    const [row] = await db
      .select({ n: count() })
      .from(couponRedemptions)
      .where(and(eq(couponRedemptions.couponId, couponId), eq(couponRedemptions.userId, userId)));
    return row?.n ?? 0;
  },

  async recordRedemption(db: Executor, couponId: string, userId: string, orderId: string) {
    await db
      .update(coupons)
      .set({ uses: sql`${coupons.uses} + 1` })
      .where(eq(coupons.id, couponId));
    await db.insert(couponRedemptions).values({ couponId, userId, orderId });
  },

  /* ───── Referral codes ───── */

  async findReferralOf(db: Executor, userId: string) {
    const [row] = await db.select().from(referralCodes).where(eq(referralCodes.userId, userId));
    return row ?? null;
  },

  /** Inserts a code for the user; null when the code (or the user's row) already exists. */
  async insertReferral(db: Executor, userId: string, code: string) {
    const [row] = await db.insert(referralCodes).values({ userId, code }).onConflictDoNothing().returning();
    return row ?? null;
  },

  async findReferralByCode(db: Executor, code: string) {
    const [row] = await db.select().from(referralCodes).where(eq(referralCodes.code, code));
    return row ?? null;
  },

  /** Orders that count as a purchase (not cancelled, not still waiting for payment). */
  async countPurchases(db: Executor, userId: string) {
    const [row] = await db
      .select({ n: count() })
      .from(orders)
      .where(and(eq(orders.userId, userId), ne(orders.status, "cancelled"), ne(orders.status, "pending_payment")));
    return row?.n ?? 0;
  },

  /* ───── Marketers ───── */

  async hasMarketerRole(db: Executor, userId: string) {
    const [row] = await db
      .select({ userId: userRoles.userId })
      .from(userRoles)
      .where(and(eq(userRoles.userId, userId), eq(userRoles.role, "marketer")));
    return Boolean(row);
  },

  async insertMarketerCode(db: Executor, values: MarketerCodeValues) {
    const [row] = await db.insert(marketerCodes).values(values).returning();
    return row;
  },

  async updateMarketerCode(db: Executor, id: string, values: Partial<MarketerCodeValues>) {
    const [row] = await db.update(marketerCodes).set(values).where(eq(marketerCodes.id, id)).returning();
    return row;
  },

  async findActiveMarketerCode(db: Executor, code: string) {
    const [row] = await db
      .select()
      .from(marketerCodes)
      .where(and(eq(marketerCodes.code, code), eq(marketerCodes.active, true)));
    return row ?? null;
  },

  async insertAttribution(db: Executor, data: { userId: string; marketerCodeId: string; expiresAt: Date }) {
    const [row] = await db.insert(attributions).values(data).returning();
    return row;
  },

  /** The newest unexpired attribution to an active marketer code. */
  async latestAttribution(db: Executor, userId: string, now: Date) {
    const [row] = await db
      .select({ code: marketerCodes })
      .from(attributions)
      .innerJoin(marketerCodes, eq(marketerCodes.id, attributions.marketerCodeId))
      .where(and(eq(attributions.userId, userId), gt(attributions.expiresAt, now), eq(marketerCodes.active, true)))
      .orderBy(desc(attributions.createdAt))
      .limit(1);
    return row?.code ?? null;
  },

  marketerCodesOf(db: Executor, userId: string) {
    return db.select().from(marketerCodes).where(eq(marketerCodes.userId, userId));
  },

  salesOfCodes(db: Executor, codeIds: string[]) {
    if (!codeIds.length) return Promise.resolve([]);
    return db
      .select({
        id: orders.id,
        total: orders.total,
        status: orders.status,
        createdAt: orders.createdAt,
        marketerCodeId: orders.marketerCodeId,
      })
      .from(orders)
      .where(inArray(orders.marketerCodeId, codeIds))
      .orderBy(desc(orders.createdAt))
      .limit(200);
  },
};
