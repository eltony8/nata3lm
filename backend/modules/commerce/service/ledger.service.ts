import type { Db } from "@/server/db/client";
import { payoutInput, type LedgerKind, type LedgerViewDto } from "@/server/modules/commerce/dto/ledger.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { ledgerRepository as repo, type NewLedgerEntry } from "@/server/modules/commerce/repository/ledger.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { assertCan, ForbiddenError, can, type Actor } from "@/server/common/permissions";
import { applyBps, splitPayment } from "@shared/money";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";

/**
 * Money owed to people (ADR-011): append-only signed entries; balance = sum (INV-3).
 * Nothing here updates or deletes a ledger row.
 */

type DbOrTx = Executor;

export const balanceOf = (db: DbOrTx, userId: string, kinds?: LedgerKind[]) => repo.sum(db, userId, kinds);

/** Ledger kinds that make up a student's wallet (credit) balance. */
export const CREDIT_KINDS = ["referral_credit", "credit_spent", "loyalty_credit", "wallet_topup"] as const;

/** Student platform credit (RULE-010): referral credit minus what was spent, plus refunds of spent credit. */
export async function creditBalance(db: DbOrTx, userId: string) {
  return balanceOf(db, userId, [...CREDIT_KINDS]);
}

/** Earnings balance for teachers/marketers: everything except student credit. */
export async function earningsBalance(db: DbOrTx, userId: string) {
  return balanceOf(db, userId, ["teacher_share", "marketer_commission", "refund_reversal", "payout", "adjustment"]);
}

/**
 * Ledger entries for one approved payment (RULE-008, RULE-009, RULE-010):
 * marketer commission on the paid amount, teacher shares on the net (split evenly across a
 * bundle's courses), referral credit for the referrer. Idempotent per payment.
 */
export async function recordPaymentEntries(
  tx: Tx,
  input: {
    paymentId: string;
    orderId: string;
    productId: string;
    paid: number;
    fee: number;
    marketer: { userId: string; commissionBps: number } | null;
    referrerUserId: string | null;
    referralRewardBps: number;
    actorId: string;
  },
) {
  if (input.paid <= 0 || (await repo.hasEntriesForPayment(tx, input.paymentId))) return;

  const courseIds = await repo.courseIdsOfProduct(tx, input.productId);
  const staff = await repo.teachersOf(tx, courseIds);

  const first = splitPayment({
    paid: input.paid,
    fee: input.fee,
    marketerCommissionBps: input.marketer?.commissionBps ?? null,
    teachers: [],
  });
  const rows: NewLedgerEntry[] = [];
  if (input.marketer && first.marketerCommission > 0)
    rows.push({
      beneficiaryId: input.marketer.userId,
      kind: "marketer_commission",
      amount: first.marketerCommission,
      orderId: input.orderId,
      paymentId: input.paymentId,
      createdBy: input.actorId,
    });
  // Net is shared evenly across the courses of the product; each course's teachers take their share.
  const perCourse = Math.floor(first.net / Math.max(1, courseIds.length));
  for (const courseId of courseIds) {
    const teachers = fitShares(
      staff.filter((s) => s.courseId === courseId).map((s) => ({ userId: s.userId, shareBps: s.revenueShareBps })),
    );
    const split = splitPayment({ paid: perCourse, fee: 0, teachers });
    for (const t of split.teacherShares)
      if (t.amount > 0)
        rows.push({
          beneficiaryId: t.userId,
          kind: "teacher_share",
          amount: t.amount,
          orderId: input.orderId,
          paymentId: input.paymentId,
          createdBy: input.actorId,
        });
  }
  if (input.referrerUserId && input.referralRewardBps > 0) {
    const reward = applyBps(input.paid, input.referralRewardBps);
    if (reward > 0)
      rows.push({
        beneficiaryId: input.referrerUserId,
        kind: "referral_credit",
        amount: reward,
        orderId: input.orderId,
        paymentId: input.paymentId,
        createdBy: input.actorId,
      });
  }
  // INV-4: what people earn from a payment never exceeds the payment.
  const owed = rows.filter((r) => r.kind !== "referral_credit").reduce((s, r) => s + r.amount, 0);
  if (owed > input.paid) throw new Error("INV-4 violated: earnings exceed payment");
  await repo.insertMany(tx, rows);
}

/** Reverses every positive entry of an order (refund, RULE-011) and gives spent credit back. */
export async function reverseOrderEntries(tx: Tx, orderId: string, actorId: string, note: string) {
  const entries = await repo.entriesOfOrder(tx, orderId);
  const rows: NewLedgerEntry[] = [];
  for (const e of entries) {
    if (e.kind === "teacher_share" || e.kind === "marketer_commission" || e.kind === "referral_credit")
      rows.push({
        beneficiaryId: e.beneficiaryId,
        kind: "refund_reversal",
        amount: -e.amount,
        orderId,
        paymentId: e.paymentId,
        note,
        createdBy: actorId,
      });
    if (e.kind === "credit_spent")
      rows.push({
        beneficiaryId: e.beneficiaryId,
        kind: "referral_credit",
        amount: -e.amount,
        orderId,
        note: `credit returned: ${note}`,
        createdBy: actorId,
      });
  }
  await repo.insertMany(tx, rows);
  return rows.length;
}

/* ───────── Reads and payouts ───────── */

export async function listLedger(db: Db, actor: Actor | null, userId: string): Promise<LedgerViewDto> {
  if (!actor) throw new ForbiddenError("self");
  if (actor.id !== userId && !can(actor, "money.manage")) throw new ForbiddenError("money.manage");
  const entries = await repo.entriesOf(db, userId, 500);
  return { entries, earnings: await earningsBalance(db, userId), credit: await creditBalance(db, userId) };
}

/** Super admin records money sent to a teacher/marketer; it can't exceed their balance. */
export async function recordPayout(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "money.manage");
  const data = payoutInput.parse(input);
  return db.transaction(async (tx) => {
    // Serialize payouts per beneficiary.
    await repo.lockBeneficiary(tx, data.beneficiaryId);
    const balance = await earningsBalance(tx, data.beneficiaryId);
    if (data.amount > balance) throw new CommerceError("wrong_status");
    const payoutId = await repo.insertPayout(tx, { ...data, paidAt: data.paidAt ?? new Date(), recordedBy: actor.id });
    await repo.insertMany(tx, [
      {
        beneficiaryId: data.beneficiaryId,
        kind: "payout",
        amount: -data.amount,
        payoutId,
        note: `${data.method} ${data.reference}`,
        createdBy: actor.id,
      },
    ]);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "payout.record",
      entity: "payouts",
      entityId: payoutId,
      after: data,
    });
    return { payoutId, balanceAfter: balance - data.amount };
  });
}

/**
 * Teacher shares of one course, scaled down proportionally when they add up to more than 100%
 * (old data, or edits made before the 100% check). A payment approval must never fail because of it.
 */
export function fitShares(teachers: { userId: string; shareBps: number }[]) {
  const total = teachers.reduce((sum, t) => sum + Math.max(0, t.shareBps), 0);
  if (total <= 10_000) return teachers;
  return teachers.map((t) => ({ ...t, shareBps: Math.floor((Math.max(0, t.shareBps) * 10_000) / total) }));
}
