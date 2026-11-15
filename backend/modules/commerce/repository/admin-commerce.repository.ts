import { desc, eq, inArray, sql } from "drizzle-orm";
import { coupons, marketerCodes, orders, payments, products, refundRequests, users } from "@/server/db/schema";
import type { RefundStatus } from "@/server/modules/commerce/repository/refunds.repository";
import type { Executor } from "@/server/common/executor";

/** Read models for the admin commerce screens (coupons, marketers, refunds). */
export const adminCommerceRepository = {
  /** Coupons with how many paid orders used each. */
  couponsWithUse(db: Executor) {
    return db
      .select({
        coupon: coupons,
        orders: sql<number>`(select count(*)::int from ${orders} o where o.coupon_id = ${coupons.id} and o.status in ('partially_paid','paid'))`,
      })
      .from(coupons)
      .orderBy(desc(coupons.createdAt));
  },

  /** Marketer codes with the marketer's name/email, paid orders and sales. */
  marketerCodesWithSales(db: Executor) {
    return db
      .select({
        code: marketerCodes,
        name: users.name,
        email: users.email,
        orders: sql<number>`(select count(*)::int from ${orders} o where o.marketer_code_id = ${marketerCodes.id} and o.status in ('partially_paid','paid'))`,
        sales: sql<number>`(select coalesce(sum(o.total),0)::int from ${orders} o where o.marketer_code_id = ${marketerCodes.id} and o.status in ('partially_paid','paid'))`,
      })
      .from(marketerCodes)
      .innerJoin(users, eq(users.id, marketerCodes.userId))
      .orderBy(desc(marketerCodes.createdAt));
  },

  async userIdByEmail(db: Executor, email: string) {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    return row?.id ?? null;
  },

  /** Refund requests with the student, product and order total (newest first). */
  refundsWithOrder(db: Executor, status: RefundStatus) {
    return db
      .select({
        request: refundRequests,
        name: users.name,
        email: users.email,
        productAr: products.titleAr,
        productEn: products.titleEn,
        orderTotal: orders.total,
      })
      .from(refundRequests)
      .innerJoin(users, eq(users.id, refundRequests.userId))
      .innerJoin(orders, eq(orders.id, refundRequests.orderId))
      .innerJoin(products, eq(products.id, orders.productId))
      .where(eq(refundRequests.status, status))
      .orderBy(desc(refundRequests.createdAt))
      .limit(200);
  },

  /** Amount paid per order (approved or later refunded payments). */
  paidByOrder(db: Executor, orderIds: string[]) {
    if (!orderIds.length) return Promise.resolve([]);
    return db
      .select({
        orderId: payments.orderId,
        amount: sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.status} in ('approved','refunded')),0)::int`,
      })
      .from(payments)
      .where(inArray(payments.orderId, orderIds))
      .groupBy(payments.orderId);
  },
};
