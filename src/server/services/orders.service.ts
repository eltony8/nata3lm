import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  auditLog,
  files,
  installmentDues,
  ledgerEntries,
  marketerCodes,
  orders,
  payments,
  products,
  users,
} from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { installmentSchedule, priceBreakdown } from "@/lib/money";
import { onPaymentApproved, onPaymentRejected } from "./notify-events.service";
import { CommerceError } from "./commerce-errors.service";
import { consumeCoupon, resolveCoupon, resolveMarketer, resolveReferral } from "./discounts.service";
import { alreadyOwns, grantProductAccess, unlockOrderEnrollments } from "./enrollments.service";
import { creditBalance, recordPaymentEntries } from "./ledger.service";
import { loadProduct } from "./products.service";
import { award } from "./loyalty.service";
import { getSetting } from "./settings.service";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/* ───────────── Quote (shared by preview and checkout) ───────────── */

export type Quote = {
  productId: string;
  plan: "full" | "installments";
  subtotal: number;
  couponDiscount: number;
  referralDiscount: number;
  creditUsed: number;
  total: number;
  schedule: { seq: number; amount: number; dueAt: Date }[];
  installmentsAvailable: boolean;
  couponId: string | null;
  referrerUserId: string | null;
  marketerCodeId: string | null;
};

export type QuoteOptions = {
  userId?: string;
  couponCode?: string | null;
  referralCode?: string | null;
  marketerCode?: string | null;
  useCredit?: boolean;
  /** Inside the checkout transaction: lock the coupon row (INV-6). */
  lock?: boolean;
};

/**
 * Server-side price and schedule; the browser's numbers are never trusted. Order of discounts:
 * coupon, then the larger of referral (first purchase) and marketer discount, then platform credit.
 */
export async function quote(
  db: Db | Tx,
  productId: string,
  plan: "full" | "installments",
  opts: QuoteOptions = {},
  now = new Date(),
) {
  const product = await loadProduct(db as Db, productId);
  if (!product) throw new CommerceError("not_found");
  if (!product.active) throw new CommerceError("inactive");
  const userId = opts.userId;
  const coupon =
    opts.couponCode && userId ? await resolveCoupon(db, opts.couponCode, userId, productId, now, opts.lock) : null;
  const referral = opts.referralCode && userId ? await resolveReferral(db, opts.referralCode, userId) : null;
  const marketer = userId ? await resolveMarketer(db, userId, opts.marketerCode, now) : null;
  const credit = opts.useCredit && userId ? await creditBalance(db, userId) : 0;
  const b = priceBreakdown({
    price: product.priceHalalas,
    coupon: coupon?.discount ?? null,
    referralBps: referral?.discountBps ?? null,
    marketerBps: marketer?.studentDiscountBps ?? null,
    creditAvailable: credit,
  });
  const schedule = product.installmentsAllowed ? installmentSchedule(b.total, product.installmentDates, now) : null;
  if (plan === "installments" && (!schedule || b.total === 0)) {
    throw new CommerceError(product.installmentsAllowed ? "no_installments_left" : "invalid_plan");
  }
  const result: Quote = {
    productId,
    plan,
    ...b,
    schedule: plan === "installments" ? schedule! : [{ seq: 1, amount: b.total, dueAt: now }],
    installmentsAvailable: Boolean(schedule && schedule.length > 1),
    couponId: coupon?.coupon.id ?? null,
    referrerUserId: referral?.referrerUserId ?? null,
    marketerCodeId: marketer?.id ?? null,
  };
  return { product, quote: result };
}

/* ───────────── Checkout (FR-061) ───────────── */

const checkoutInput = z.object({
  productId: z.string().uuid(),
  plan: z.enum(["full", "installments"]),
  couponCode: z.string().trim().max(30).nullish(),
  referralCode: z.string().trim().max(30).nullish(),
  marketerCode: z.string().trim().max(30).nullish(),
  useCredit: z.boolean().default(false),
});

/**
 * Creates the order and its due schedule (one row for full payment). An unpaid order for the same
 * product is cancelled and replaced (codes may have changed). A zero total (full coupon or credit)
 * is paid at once.
 */
export async function createOrder(db: Db, actor: Actor | null, input: unknown, now = new Date()) {
  if (!actor) throw new ForbiddenError("self");
  const data = checkoutInput.parse(input);
  return db.transaction(async (tx) => {
    const { product, quote: q } = await quote(
      tx,
      data.productId,
      data.plan,
      {
        userId: actor.id,
        couponCode: data.couponCode,
        referralCode: data.referralCode,
        marketerCode: data.marketerCode,
        useCredit: data.useCredit,
        lock: true,
      },
      now,
    );
    if (await alreadyOwns(tx, actor.id, product, now)) throw new CommerceError("already_enrolled");
    const open = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.userId, actor.id), eq(orders.productId, product.id), eq(orders.status, "pending_payment")));
    for (const o of open) {
      const [pending] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.orderId, o.id), eq(payments.status, "pending_review")));
      if (pending) throw new CommerceError("wrong_status");
      await cancelOrderTx(tx, o.id, actor.id, "replaced by a new checkout");
    }

    const [order] = await tx
      .insert(orders)
      .values({
        userId: actor.id,
        productId: product.id,
        plan: data.plan,
        subtotal: q.subtotal,
        couponDiscount: q.couponDiscount,
        referralDiscount: q.referralDiscount,
        creditUsed: q.creditUsed,
        total: q.total,
        couponId: q.couponId,
        referralCodeUserId: q.referrerUserId,
        marketerCodeId: q.marketerCodeId,
      })
      .returning({ id: orders.id });
    const dues = await tx
      .insert(installmentDues)
      .values(
        q.schedule.map((s) => ({
          orderId: order.id,
          seq: s.seq,
          amount: s.amount,
          dueAt: s.dueAt,
          status: s.dueAt.getTime() <= now.getTime() ? ("due" as const) : ("upcoming" as const),
        })),
      )
      .returning({ id: installmentDues.id });
    if (q.couponId) await consumeCoupon(tx, q.couponId, actor.id, order.id);
    if (q.creditUsed > 0)
      await tx.insert(ledgerEntries).values({
        beneficiaryId: actor.id,
        kind: "credit_spent",
        amount: -q.creditUsed,
        orderId: order.id,
        createdBy: actor.id,
      });
    await tx
      .insert(auditLog)
      .values({ actorId: actor.id, action: "order.create", entity: "orders", entityId: order.id, after: q });

    if (q.total === 0) {
      const [payment] = await tx
        .insert(payments)
        .values({
          orderId: order.id,
          installmentDueId: dues[0].id,
          provider: "manual",
          amount: 0,
          status: "approved",
          reviewedAt: now,
        })
        .returning({ id: payments.id });
      await applyApprovedPayment(tx, payment.id, actor.id, now);
    }
    return { orderId: order.id, total: q.total, paid: q.total === 0 };
  });
}

/** Cancels an unpaid order: dues waived, the coupon use stays consumed, spent credit is returned. */
async function cancelOrderTx(tx: Tx, orderId: string, actorId: string, reason: string) {
  await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, orderId));
  await tx.update(installmentDues).set({ status: "waived" }).where(eq(installmentDues.orderId, orderId));
  const spent = await tx
    .select()
    .from(ledgerEntries)
    .where(and(eq(ledgerEntries.orderId, orderId), eq(ledgerEntries.kind, "credit_spent")));
  for (const e of spent)
    await tx.insert(ledgerEntries).values({
      beneficiaryId: e.beneficiaryId,
      kind: "referral_credit",
      amount: -e.amount,
      orderId,
      note: "credit returned: order cancelled",
      createdBy: actorId,
    });
  await tx
    .insert(auditLog)
    .values({ actorId, action: "order.cancel", entity: "orders", entityId: orderId, after: { reason } });
}

export async function cancelOrder(db: Db, actor: Actor | null, orderId: string) {
  if (!actor) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order || order.userId !== actor.id) throw new CommerceError("not_found");
    if (order.status !== "pending_payment") throw new CommerceError("wrong_status");
    const [pending] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending_review")));
    if (pending) throw new CommerceError("wrong_status");
    await cancelOrderTx(tx, orderId, actor.id, "cancelled by the student");
  });
}

/** The earliest unpaid due of an order: the only one a student can pay next. */
async function nextUnpaidDue(tx: Db | Tx, orderId: string) {
  const [due] = await tx
    .select()
    .from(installmentDues)
    .where(and(eq(installmentDues.orderId, orderId), inArray(installmentDues.status, ["upcoming", "due", "overdue"])))
    .orderBy(asc(installmentDues.seq))
    .limit(1);
  return due ?? null;
}

/* ───────────── Bank transfer (FR-062) ───────────── */

const transferInput = z.object({ orderId: z.string().uuid(), receiptFileId: z.string().uuid() });

/** The student uploads a receipt for the next unpaid installment (or the full amount). */
export async function submitBankTransfer(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = transferInput.parse(input);
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, data.orderId)).for("update");
    if (!order || order.userId !== actor.id) throw new CommerceError("not_found");
    if (order.status !== "pending_payment" && order.status !== "partially_paid")
      throw new CommerceError("wrong_status");
    const [file] = await tx.select().from(files).where(eq(files.id, data.receiptFileId));
    if (!file || file.ownerId !== actor.id || file.purpose !== "receipt" || !file.uploaded)
      throw new CommerceError("receipt_invalid");
    const due = await nextUnpaidDue(tx, order.id);
    if (!due) throw new CommerceError("wrong_status");
    const [pending] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.installmentDueId, due.id), eq(payments.status, "pending_review")));
    if (pending) throw new CommerceError("wrong_status");
    const [payment] = await tx
      .insert(payments)
      .values({
        orderId: order.id,
        installmentDueId: due.id,
        provider: "bank_transfer",
        amount: due.amount,
        status: "pending_review",
        receiptFileId: file.id,
      })
      .returning({ id: payments.id });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "payment.submit",
      entity: "payments",
      entityId: payment.id,
      after: { orderId: order.id, dueSeq: due.seq, amount: due.amount },
    });
    return { paymentId: payment.id };
  });
}

/* ───────────── Approval (FR-063) ───────────── */

/**
 * Marks a payment approved inside an existing transaction: the due becomes paid, the order
 * moves to partially_paid/paid, and access is granted (first payment) or unlocked (later ones).
 * Ledger entries (RULE-008/009/010) are added here in S6.
 */
export async function applyApprovedPayment(tx: Tx, paymentId: string, actorId: string, now = new Date()) {
  const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
  if (!payment) throw new CommerceError("not_found");
  const [order] = await tx.select().from(orders).where(eq(orders.id, payment.orderId)).for("update");
  if (payment.installmentDueId)
    await tx
      .update(installmentDues)
      .set({ status: "paid", paidAt: now })
      .where(eq(installmentDues.id, payment.installmentDueId));
  const remaining = await nextUnpaidDue(tx, order.id);
  const newStatus = remaining ? "partially_paid" : "paid";
  const firstPayment = order.status === "pending_payment";
  await tx.update(orders).set({ status: newStatus }).where(eq(orders.id, order.id));
  // Money owed (RULE-008/009/010): teacher shares, marketer commission, referral credit.
  const marketer = order.marketerCodeId
    ? (await tx.select().from(marketerCodes).where(eq(marketerCodes.id, order.marketerCodeId)))[0]
    : null;
  await recordPaymentEntries(tx, {
    paymentId: payment.id,
    orderId: order.id,
    productId: order.productId,
    paid: payment.amount,
    fee: payment.feeHalalas,
    marketer: marketer ? { userId: marketer.userId, commissionBps: marketer.commissionBps } : null,
    referrerUserId: order.referralCodeUserId,
    referralRewardBps: order.referralCodeUserId ? await getSetting(tx as unknown as Db, "referral_reward_bps") : 0,
    actorId,
  });
  // Loyalty: points for every SAR paid; the referrer earns a bonus on the referred student's first payment.
  const perSar = (await getSetting(tx as unknown as Db, "loyalty")).perSar;
  if (payment.amount > 0 && perSar > 0)
    await award(tx, order.userId, "purchase", payment.id, Math.floor(payment.amount / 100) * perSar);
  if (firstPayment && order.referralCodeUserId)
    await award(tx, order.referralCodeUserId, "referral_signup", order.userId);
  if (firstPayment) {
    const product = await loadProduct(tx as unknown as Db, order.productId);
    await grantProductAccess(tx, {
      userId: order.userId,
      product: product!,
      orderId: order.id,
      source: "order",
      actorId,
    });
  } else {
    await unlockOrderEnrollments(tx, order.id, actorId, "installment_paid");
  }
  return { orderId: order.id, orderStatus: newStatus, firstPayment };
}

export async function approvePayment(db: Db, actor: Actor | null, paymentId: string) {
  assertCan(actor, "commerce.manage");
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!payment) throw new CommerceError("not_found");
    if (payment.status !== "pending_review") throw new CommerceError("wrong_status");
    await tx
      .update(payments)
      .set({ status: "approved", reviewedBy: actor.id, reviewedAt: new Date() })
      .where(eq(payments.id, paymentId));
    const result = await applyApprovedPayment(tx, paymentId, actor.id);
    await onPaymentApproved(tx, result.orderId, result.firstPayment);
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "payment.approve",
      entity: "payments",
      entityId: paymentId,
      before: { status: "pending_review" },
      after: { status: "approved", ...result },
    });
    return result;
  });
}

export async function rejectPayment(db: Db, actor: Actor | null, paymentId: string, reason: unknown) {
  assertCan(actor, "commerce.manage");
  const text = z.string().trim().min(3).max(500).parse(reason);
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!payment) throw new CommerceError("not_found");
    if (payment.status !== "pending_review") throw new CommerceError("wrong_status");
    await tx
      .update(payments)
      .set({ status: "rejected", reviewedBy: actor.id, reviewedAt: new Date(), rejectReason: text })
      .where(eq(payments.id, paymentId));
    await onPaymentRejected(tx, payment.orderId, text);
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "payment.reject",
      entity: "payments",
      entityId: paymentId,
      after: { reason: text },
    });
  });
}

/* ───────────── Manual activation (FR-066) ───────────── */

const manualInput = z.object({
  userId: z.string().min(1).max(100),
  productId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});

/** Grants a product without payment (e.g. paid on WhatsApp). Recorded as a zero-amount manual order. */
export async function manualActivate(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "commerce.manage");
  const data = manualInput.parse(input);
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ id: users.id }).from(users).where(eq(users.id, data.userId));
    if (!user) throw new CommerceError("not_found");
    const product = await loadProduct(tx as unknown as Db, data.productId);
    if (!product) throw new CommerceError("not_found");
    const [order] = await tx
      .insert(orders)
      .values({
        userId: data.userId,
        productId: product.id,
        plan: "full",
        subtotal: product.priceHalalas,
        couponDiscount: product.priceHalalas,
        total: 0,
        status: "paid",
      })
      .returning({ id: orders.id });
    await tx.insert(payments).values({
      orderId: order.id,
      provider: "manual",
      amount: 0,
      status: "approved",
      reviewedBy: actor.id,
      reviewedAt: new Date(),
    });
    await grantProductAccess(tx, {
      userId: data.userId,
      product,
      orderId: order.id,
      source: "manual",
      actorId: actor.id,
    });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "enrollment.manual_activate",
      entity: "users",
      entityId: data.userId,
      after: { productId: product.id, orderId: order.id, reason: data.reason },
    });
    await onPaymentApproved(tx, order.id, true);
    return { orderId: order.id };
  });
}

/* ───────────── Reads ───────────── */

/** The student's orders with dues and payments (FR-074). */
export async function listMyOrders(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const rows = await db
    .select({ order: orders, product: products })
    .from(orders)
    .innerJoin(products, eq(products.id, orders.productId))
    .where(and(eq(orders.userId, actor.id), ne(orders.status, "cancelled")))
    .orderBy(desc(orders.createdAt));
  const ids = rows.map((r) => r.order.id);
  const [dues, pays] = ids.length
    ? await Promise.all([
        db
          .select()
          .from(installmentDues)
          .where(inArray(installmentDues.orderId, ids))
          .orderBy(asc(installmentDues.seq)),
        db.select().from(payments).where(inArray(payments.orderId, ids)).orderBy(desc(payments.createdAt)),
      ])
    : [[], []];
  return rows.map(({ order, product }) => ({
    ...order,
    product: { id: product.id, titleAr: product.titleAr, titleEn: product.titleEn, type: product.type },
    dues: dues.filter((d) => d.orderId === order.id),
    payments: pays
      .filter((p) => p.orderId === order.id)
      .map((p) => ({
        id: p.id,
        amount: p.amount,
        status: p.status,
        provider: p.provider,
        rejectReason: p.rejectReason,
        createdAt: p.createdAt,
      })),
  }));
}

/** Admin payments inbox (pending first), with the student and the product. */
export async function listPaymentsForReview(
  db: Db,
  actor: Actor | null,
  status: "pending_review" | "approved" | "rejected" = "pending_review",
) {
  assertCan(actor, "commerce.manage");
  return db
    .select({
      id: payments.id,
      amount: payments.amount,
      provider: payments.provider,
      status: payments.status,
      createdAt: payments.createdAt,
      receiptFileId: payments.receiptFileId,
      rejectReason: payments.rejectReason,
      orderId: orders.id,
      plan: orders.plan,
      dueSeq: installmentDues.seq,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      productTitleAr: products.titleAr,
      productTitleEn: products.titleEn,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(users, eq(users.id, orders.userId))
    .innerJoin(products, eq(products.id, orders.productId))
    .leftJoin(installmentDues, eq(installmentDues.id, payments.installmentDueId))
    .where(eq(payments.status, status))
    .orderBy(status === "pending_review" ? asc(payments.createdAt) : desc(payments.createdAt))
    .limit(200);
}
