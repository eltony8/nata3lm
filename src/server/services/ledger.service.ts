import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, courseStaff, ledgerEntries, ledgerKinds, payouts, productItems } from "@/server/db/schema";
import { assertCan, ForbiddenError, can, type Actor } from "@/server/permissions";
import { applyBps, splitPayment } from "@/lib/money";
import { CommerceError } from "./commerce-errors.service";

/**
 * Money owed to people (ADR-011): append-only signed entries; balance = sum (INV-3).
 * Nothing here updates or deletes a ledger row.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export async function balanceOf(db: DbOrTx, userId: string, kinds?: (typeof ledgerKinds)[number][]) {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${ledgerEntries.amount}), 0)::int` })
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.beneficiaryId, userId), kinds ? inArray(ledgerEntries.kind, kinds) : undefined));
  return Number(row?.total ?? 0);
}

/** Student platform credit (RULE-010): referral credit minus what was spent, plus refunds of spent credit. */
export async function creditBalance(db: DbOrTx, userId: string) {
  return balanceOf(db, userId, ["referral_credit", "credit_spent", "loyalty_credit"]);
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
  const [existing] = await tx
    .select({ id: ledgerEntries.id })
    .from(ledgerEntries)
    .where(eq(ledgerEntries.paymentId, input.paymentId))
    .limit(1);
  if (existing || input.paid <= 0) return;

  const items = await tx
    .select({ courseId: productItems.courseId })
    .from(productItems)
    .where(eq(productItems.productId, input.productId));
  const courseIds = [...new Set(items.map((i) => i.courseId))];
  const staff = courseIds.length
    ? await tx
        .select()
        .from(courseStaff)
        .where(and(inArray(courseStaff.courseId, courseIds), eq(courseStaff.role, "teacher")))
    : [];

  const first = splitPayment({
    paid: input.paid,
    fee: input.fee,
    marketerCommissionBps: input.marketer?.commissionBps ?? null,
    teachers: [],
  });
  const rows: (typeof ledgerEntries.$inferInsert)[] = [];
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
    const teachers = staff
      .filter((s) => s.courseId === courseId)
      .map((s) => ({ userId: s.userId, shareBps: s.revenueShareBps }));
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
  if (rows.length) await tx.insert(ledgerEntries).values(rows);
}

/** Reverses every positive entry of an order (refund, RULE-011) and gives spent credit back. */
export async function reverseOrderEntries(tx: Tx, orderId: string, actorId: string, note: string) {
  const entries = await tx.select().from(ledgerEntries).where(eq(ledgerEntries.orderId, orderId));
  const rows: (typeof ledgerEntries.$inferInsert)[] = [];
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
  if (rows.length) await tx.insert(ledgerEntries).values(rows);
  return rows.length;
}

/* ───────── Reads and payouts ───────── */

export async function listLedger(db: Db, actor: Actor | null, userId: string) {
  if (!actor) throw new ForbiddenError("self");
  if (actor.id !== userId && !can(actor, "money.manage")) throw new ForbiddenError("money.manage");
  const entries = await db
    .select()
    .from(ledgerEntries)
    .where(eq(ledgerEntries.beneficiaryId, userId))
    .orderBy(desc(ledgerEntries.createdAt))
    .limit(500);
  return { entries, earnings: await earningsBalance(db, userId), credit: await creditBalance(db, userId) };
}

const payoutInput = z.object({
  beneficiaryId: z.string().min(1).max(100),
  amount: z.coerce.number().int().positive(),
  method: z.string().trim().min(2).max(60),
  reference: z.string().trim().min(2).max(200),
  paidAt: z.coerce.date().optional(),
});

/** Super admin records money sent to a teacher/marketer; it can't exceed their balance. */
export async function recordPayout(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "money.manage");
  const data = payoutInput.parse(input);
  return db.transaction(async (tx) => {
    // Serialize payouts per beneficiary.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${data.beneficiaryId}))`);
    const balance = await earningsBalance(tx, data.beneficiaryId);
    if (data.amount > balance) throw new CommerceError("wrong_status");
    const [payout] = await tx
      .insert(payouts)
      .values({ ...data, paidAt: data.paidAt ?? new Date(), recordedBy: actor.id })
      .returning({ id: payouts.id });
    await tx.insert(ledgerEntries).values({
      beneficiaryId: data.beneficiaryId,
      kind: "payout",
      amount: -data.amount,
      payoutId: payout.id,
      note: `${data.method} ${data.reference}`,
      createdBy: actor.id,
    });
    await tx
      .insert(auditLog)
      .values({ actorId: actor.id, action: "payout.record", entity: "payouts", entityId: payout.id, after: data });
    return { payoutId: payout.id, balanceAfter: balance - data.amount };
  });
}
