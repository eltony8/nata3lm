import type { Db } from "@/server/db/client";
import { decisionInput, refundReasonInput, type RefundEligibility } from "@/server/modules/commerce/dto/refunds.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { refundsRepository as repo } from "@/server/modules/commerce/repository/refunds.repository";
import type { Executor } from "@/server/common/executor";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import { reverseOrderEntries } from "@/server/modules/commerce/service/ledger.service";
import { onRefundDecided } from "@/server/modules/notifications/service/notify-events.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";

/** Refunds (FR-071, RULE-011). */

export type { RefundEligibility } from "@/server/modules/commerce/dto/refunds.dto";

type DbOrTx = Executor;

/**
 * Share of the order's content the student consumed, in basis points: lessons completed, or with
 * at least half the video watched or half the text read, over all lessons the order grants.
 */
export async function consumptionBps(db: DbOrTx, userId: string, orderId: string) {
  const order = await repo.findOrder(db, orderId);
  if (!order) return 0;
  const items = await repo.itemsOfProduct(db, order.productId);
  const lessonIds = new Set<string>();
  for (const item of items) {
    if (item.lessonId) lessonIds.add(item.lessonId);
    else {
      (await repo.lessonIdsOfCourse(db, item.courseId)).forEach((id) => lessonIds.add(id));
    }
  }
  if (!lessonIds.size) return 0;
  // A lesson counts as consumed when completed, or ≥ 50% of its video watched, or ≥ 50% read.
  const rows = await repo.progressOf(db, userId, [...lessonIds]);
  const consumed = rows.filter((r) => r.completedAt || r.videoBps >= 5000 || r.readBps >= 5000).length;
  return Math.round((consumed * 10_000) / lessonIds.size);
}

/** Eligibility shown to the student before requesting (AC-017). */
export async function refundEligibility(
  db: Db,
  userId: string,
  orderId: string,
  now = new Date(),
): Promise<RefundEligibility> {
  const order = await repo.findOrder(db, orderId);
  if (!order || order.userId !== userId) throw new CommerceError("not_found");
  const consumption = await consumptionBps(db, userId, orderId);
  const approved = await repo.approvedPayments(db, orderId);
  const paidTotal = approved.reduce((s, p) => s + p.amount, 0);
  if ((order.status !== "paid" && order.status !== "partially_paid") || paidTotal === 0)
    return { eligible: false, reason: "not_paid", consumptionBps: consumption };
  if (await repo.hasPendingRequest(db, orderId))
    return { eligible: false, reason: "already_requested", consumptionBps: consumption };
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
  const text = refundReasonInput.parse(reason);
  const elig = await refundEligibility(db, actor.id, orderId);
  if (!elig.eligible) throw new RefundError(elig.reason);
  return db.transaction(async (tx) => {
    const refundId = await repo.insertRequest(tx, {
      orderId,
      userId: actor.id,
      reason: text,
      consumptionBps: elig.consumptionBps,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "refund.request",
      entity: "refund_requests",
      entityId: refundId,
      after: { orderId, consumptionBps: elig.consumptionBps },
    });
    return { refundId };
  });
}

export class RefundError extends Error {
  constructor(public readonly code: "not_paid" | "window_passed" | "consumed_too_much" | "already_requested") {
    super(code);
    this.name = "RefundError";
  }
}

/**
 * Super admin decides (RULE-015). Approval: payments refunded, order refunded, the order's
 * enrollments refunded (access ends), unpaid dues waived, ledger entries reversed. The money
 * itself is returned outside the platform; `payoutReference` records how.
 */
export async function decideRefund(db: Db, actor: Actor | null, refundId: string, input: unknown) {
  assertCan(actor, "money.manage");
  const data = decisionInput.parse(input);
  return db.transaction(async (tx) => {
    const req = await repo.findRequestForUpdate(tx, refundId);
    if (!req) throw new CommerceError("not_found");
    if (req.status !== "pending") throw new CommerceError("wrong_status");
    await repo.updateRequest(tx, refundId, {
      status: data.decision,
      decidedBy: actor.id,
      decidedAt: new Date(),
      note: data.note,
      payoutReference: data.payoutReference ?? null,
    });
    let reversed = 0;
    if (data.decision === "approved") {
      await repo.markOrderRefunded(tx, req.orderId);
      reversed = await reverseOrderEntries(tx, req.orderId, actor.id, `refund ${refundId}`);
    }
    await onRefundDecided(tx, req.orderId, data.decision === "approved");
    await auditRepository.insert(tx, {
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
  return repo.listRequests(db, status);
}
