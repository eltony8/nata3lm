import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  auditLog,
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
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { CommerceError } from "./commerce-errors.service";
import { reverseOrderEntries } from "./ledger.service";
import { onRefundDecided } from "./notify-events.service";
import { getSetting } from "./settings.service";

/** Refunds (FR-071, RULE-011). */

type DbOrTx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Share of the order's content the student consumed, in basis points: lessons completed, or with
 * at least half the video watched or half the text read, over all lessons the order grants.
 */
export async function consumptionBps(db: DbOrTx, userId: string, orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return 0;
  const items = await db.select().from(productItems).where(eq(productItems.productId, order.productId));
  const lessonIds = new Set<string>();
  for (const item of items) {
    if (item.lessonId) lessonIds.add(item.lessonId);
    else {
      const rows = await db
        .select({ id: lessons.id })
        .from(lessons)
        .innerJoin(units, eq(units.id, lessons.unitId))
        .where(eq(units.courseId, item.courseId));
      rows.forEach((r) => lessonIds.add(r.id));
    }
  }
  if (!lessonIds.size) return 0;
  // A lesson counts as consumed when completed, or ≥ 50% of its video watched, or ≥ 50% read.
  const rows = await db
    .select()
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), inArray(lessonProgress.lessonId, [...lessonIds])));
  const consumed = rows.filter((r) => r.completedAt || r.videoBps >= 5000 || r.readBps >= 5000).length;
  return Math.round((consumed * 10_000) / lessonIds.size);
}

export type RefundEligibility =
  | { eligible: true; consumptionBps: number; daysLeft: number; refundable: number }
  | {
      eligible: false;
      reason: "not_paid" | "window_passed" | "consumed_too_much" | "already_requested";
      consumptionBps: number;
    };

/** Eligibility shown to the student before requesting (AC-017). */
export async function refundEligibility(
  db: Db,
  userId: string,
  orderId: string,
  now = new Date(),
): Promise<RefundEligibility> {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order || order.userId !== userId) throw new CommerceError("not_found");
  const consumption = await consumptionBps(db, userId, orderId);
  const approved = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "approved")))
    .orderBy(asc(payments.reviewedAt));
  const paidTotal = approved.reduce((s, p) => s + p.amount, 0);
  if ((order.status !== "paid" && order.status !== "partially_paid") || paidTotal === 0)
    return { eligible: false, reason: "not_paid", consumptionBps: consumption };
  const [open] = await db
    .select({ id: refundRequests.id })
    .from(refundRequests)
    .where(and(eq(refundRequests.orderId, orderId), eq(refundRequests.status, "pending")));
  if (open) return { eligible: false, reason: "already_requested", consumptionBps: consumption };
  const windowDays = await getSetting(db, "refund_window_days");
  const firstPaidAt = approved[0].reviewedAt ?? approved[0].createdAt;
  const daysSince = (now.getTime() - firstPaidAt.getTime()) / 86_400_000;
  if (daysSince > windowDays) return { eligible: false, reason: "window_passed", consumptionBps: consumption };
  if (consumption >= (await getSetting(db, "refund_max_consumption_bps")))
    return { eligible: false, reason: "consumed_too_much", consumptionBps: consumption };
  return {
    eligible: true,
    consumptionBps: consumption,
    daysLeft: Math.max(0, Math.floor(windowDays - daysSince)),
    refundable: paidTotal,
  };
}

export async function requestRefund(db: Db, actor: Actor | null, orderId: string, reason: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const text = z.string().trim().min(5).max(1000).parse(reason);
  const elig = await refundEligibility(db, actor.id, orderId);
  if (!elig.eligible) throw new RefundError(elig.reason);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(refundRequests)
      .values({ orderId, userId: actor.id, reason: text, consumptionBps: elig.consumptionBps })
      .returning({ id: refundRequests.id });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "refund.request",
      entity: "refund_requests",
      entityId: row.id,
      after: { orderId, consumptionBps: elig.consumptionBps },
    });
    return { refundId: row.id };
  });
}

export class RefundError extends Error {
  constructor(public readonly code: "not_paid" | "window_passed" | "consumed_too_much" | "already_requested") {
    super(code);
    this.name = "RefundError";
  }
}

const decisionInput = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().min(3).max(1000),
  payoutReference: z.string().trim().max(200).nullish(),
});

/**
 * Super admin decides (RULE-015). Approval: payments refunded, order refunded, the order's
 * enrollments refunded (access ends), unpaid dues waived, ledger entries reversed. The money
 * itself is returned outside the platform; `payoutReference` records how.
 */
export async function decideRefund(db: Db, actor: Actor | null, refundId: string, input: unknown) {
  assertCan(actor, "money.manage");
  const data = decisionInput.parse(input);
  return db.transaction(async (tx) => {
    const [req] = await tx.select().from(refundRequests).where(eq(refundRequests.id, refundId)).for("update");
    if (!req) throw new CommerceError("not_found");
    if (req.status !== "pending") throw new CommerceError("wrong_status");
    await tx
      .update(refundRequests)
      .set({
        status: data.decision,
        decidedBy: actor.id,
        decidedAt: new Date(),
        note: data.note,
        payoutReference: data.payoutReference ?? null,
      })
      .where(eq(refundRequests.id, refundId));
    let reversed = 0;
    if (data.decision === "approved") {
      await tx
        .update(payments)
        .set({ status: "refunded" })
        .where(and(eq(payments.orderId, req.orderId), eq(payments.status, "approved")));
      await tx.update(orders).set({ status: "refunded" }).where(eq(orders.id, req.orderId));
      await tx
        .update(enrollments)
        .set({ status: "refunded" })
        .where(and(eq(enrollments.orderId, req.orderId), inArray(enrollments.status, ["active", "locked"])));
      await tx
        .update(installmentDues)
        .set({ status: "waived" })
        .where(
          and(
            eq(installmentDues.orderId, req.orderId),
            inArray(installmentDues.status, ["upcoming", "due", "overdue"]),
          ),
        );
      reversed = await reverseOrderEntries(tx, req.orderId, actor.id, `refund ${refundId}`);
    }
    await onRefundDecided(tx, req.orderId, data.decision === "approved");
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: `refund.${data.decision}`,
      entity: "refund_requests",
      entityId: refundId,
      after: { ...data, reversedEntries: reversed },
    });
    return { reversed };
  });
}

export async function listRefundRequests(
  db: Db,
  actor: Actor | null,
  status: "pending" | "approved" | "rejected" = "pending",
) {
  assertCan(actor, "money.manage");
  return db
    .select()
    .from(refundRequests)
    .where(eq(refundRequests.status, status))
    .orderBy(asc(refundRequests.createdAt));
}
