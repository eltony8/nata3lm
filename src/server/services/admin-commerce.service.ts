import { desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { coupons, marketerCodes, orders, payments, products, refundRequests, users } from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { consumptionBps } from "./refunds.service";
import { saveMarketerCode } from "./discounts.service";

/** Read models for the admin commerce screens (coupons, marketers, refunds). */

/** Coupons with how many times each was used. */
export async function listCouponsWithUse(db: Db, actor: Actor | null) {
  assertCan(actor, "commerce.manage");
  return db
    .select({
      coupon: coupons,
      orders: sql<number>`(select count(*)::int from ${orders} o where o.coupon_id = ${coupons.id} and o.status in ('partially_paid','paid'))`,
    })
    .from(coupons)
    .orderBy(desc(coupons.createdAt));
}

/** Marketer codes with the marketer's name/email and paid orders. Super admin (RULE-015). */
export async function listMarketerCodes(db: Db, actor: Actor | null) {
  assertCan(actor, "money.manage");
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
}

/** Creates a marketer code from the marketer's email (the user must hold the marketer role). */
export async function saveMarketerCodeByEmail(
  db: Db,
  actor: Actor | null,
  input: { email: string; code: string; commissionBps: number; studentDiscountBps?: number; active?: boolean },
  id?: string,
) {
  assertCan(actor, "money.manage");
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      eq(
        users.email,
        String(input.email ?? "")
          .trim()
          .toLowerCase(),
      ),
    );
  if (!u) throw new ForbiddenError("self");
  return saveMarketerCode(db, actor, { ...input, userId: u.id }, id);
}

/** Refund requests with the student, product, amount paid and how much they consumed. */
export async function listRefundsDetailed(
  db: Db,
  actor: Actor | null,
  status: "pending" | "approved" | "rejected" = "pending",
) {
  assertCan(actor, "money.manage");
  const rows = await db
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
  const orderIds = rows.map((r) => r.request.orderId);
  const paid = orderIds.length
    ? await db
        .select({
          orderId: payments.orderId,
          amount: sql<number>`coalesce(sum(${payments.amount}) filter (where ${payments.status} in ('approved','refunded')),0)::int`,
        })
        .from(payments)
        .where(inArray(payments.orderId, orderIds))
        .groupBy(payments.orderId)
    : [];
  const out = [];
  for (const r of rows)
    out.push({
      ...r,
      paid: paid.find((p) => p.orderId === r.request.orderId)?.amount ?? 0,
      consumptionBps: await consumptionBps(db, r.request.userId, r.request.orderId),
    });
  return out;
}
