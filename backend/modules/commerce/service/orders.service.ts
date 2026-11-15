import type { Db } from "@/server/db/client";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import { installmentSchedule, priceBreakdown } from "@shared/money";
import {
  checkoutInput,
  manualInput,
  rejectReasonInput,
  transferInput,
  type Quote,
  type QuoteOptions,
} from "@/server/modules/commerce/dto/orders.dto";
import { ordersMapper } from "@/server/modules/commerce/mapper/orders.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { ledgerRepository } from "@/server/modules/commerce/repository/ledger.repository";
import { ordersRepository as orders } from "@/server/modules/commerce/repository/orders.repository";
import { paymentsRepository as payments } from "@/server/modules/commerce/repository/payments.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { onPaymentApproved, onPaymentRejected } from "@/server/modules/notifications/service/notify-events.service";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import {
  consumeCoupon,
  resolveCoupon,
  resolveMarketer,
  resolveReferral,
} from "@/server/modules/commerce/service/discounts.service";
import {
  alreadyOwns,
  grantProductAccess,
  unlockOrderEnrollments,
} from "@/server/modules/commerce/service/enrollments.service";
import { creditBalance, recordPaymentEntries } from "@/server/modules/commerce/service/ledger.service";
import { loadProduct } from "@/server/modules/commerce/service/products.service";
import { award } from "@/server/modules/loyalty/service/loyalty.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";

export type { Quote, QuoteOptions } from "@/server/modules/commerce/dto/orders.dto";

/* ───────────── Quote (shared by preview and checkout) ───────────── */

/**
 * Server-side price and schedule; the browser's numbers are never trusted. Order of discounts:
 * coupon, then the larger of referral (first purchase) and marketer discount, then platform credit.
 */
export async function quote(
  db: Executor,
  productId: string,
  plan: "full" | "installments",
  opts: QuoteOptions = {},
  now = new Date(),
) {
  const product = await loadProduct(db, productId);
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
    for (const o of await orders.unpaidOrdersFor(tx, actor.id, product.id)) {
      if (await payments.hasPendingForOrder(tx, o.id)) throw new CommerceError("wrong_status");
      await cancelOrderTx(tx, o.id, actor.id, "replaced by a new checkout");
    }

    const orderId = await orders.insert(tx, {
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
    });
    const dueIds = await orders.insertDues(
      tx,
      q.schedule.map((s) => ({
        orderId,
        seq: s.seq,
        amount: s.amount,
        dueAt: s.dueAt,
        status: s.dueAt.getTime() <= now.getTime() ? "due" : "upcoming",
      })),
    );
    if (q.couponId) await consumeCoupon(tx, q.couponId, actor.id, orderId);
    if (q.creditUsed > 0)
      await ledgerRepository.insertMany(tx, [
        { beneficiaryId: actor.id, kind: "credit_spent", amount: -q.creditUsed, orderId, createdBy: actor.id },
      ]);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "order.create",
      entity: "orders",
      entityId: orderId,
      after: q,
    });

    if (q.total === 0) {
      const paymentId = await payments.insert(tx, {
        orderId,
        installmentDueId: dueIds[0],
        provider: "manual",
        amount: 0,
        status: "approved",
        reviewedAt: now,
      });
      await applyApprovedPayment(tx, paymentId, actor.id, now);
    }
    return { orderId, total: q.total, paid: q.total === 0 };
  });
}

/** Cancels an unpaid order: dues waived, the coupon use stays consumed, spent credit is returned. */
async function cancelOrderTx(tx: Tx, orderId: string, actorId: string, reason: string) {
  await orders.update(tx, orderId, { status: "cancelled" });
  await orders.waiveAllDues(tx, orderId);
  const spent = await orders.creditSpentOf(tx, orderId);
  await ledgerRepository.insertMany(
    tx,
    spent.map((e) => ({
      beneficiaryId: e.beneficiaryId,
      kind: "referral_credit" as const,
      amount: -e.amount,
      orderId,
      note: "credit returned: order cancelled",
      createdBy: actorId,
    })),
  );
  await auditRepository.insert(tx, {
    actorId,
    action: "order.cancel",
    entity: "orders",
    entityId: orderId,
    after: { reason },
  });
}

export async function cancelOrder(db: Db, actor: Actor | null, orderId: string) {
  if (!actor) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const order = await orders.findForUpdate(tx, orderId);
    if (!order || order.userId !== actor.id) throw new CommerceError("not_found");
    if (order.status !== "pending_payment") throw new CommerceError("wrong_status");
    if (await payments.hasPendingForOrder(tx, orderId)) throw new CommerceError("wrong_status");
    await cancelOrderTx(tx, orderId, actor.id, "cancelled by the student");
  });
}

/* ───────────── Bank transfer (FR-062) ───────────── */

/** The student uploads a receipt for the next unpaid installment (or the full amount). */
export async function submitBankTransfer(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = transferInput.parse(input);
  return db.transaction(async (tx) => {
    const order = await orders.findForUpdate(tx, data.orderId);
    if (!order || order.userId !== actor.id) throw new CommerceError("not_found");
    if (order.status !== "pending_payment" && order.status !== "partially_paid")
      throw new CommerceError("wrong_status");
    const file = await orders.findFile(tx, data.receiptFileId);
    if (!file || file.ownerId !== actor.id || file.purpose !== "receipt" || !file.uploaded)
      throw new CommerceError("receipt_invalid");
    // The earliest unpaid due is the only one a student can pay next.
    const due = await orders.nextUnpaidDue(tx, order.id);
    if (!due) throw new CommerceError("wrong_status");
    if (await payments.hasPendingForDue(tx, due.id)) throw new CommerceError("wrong_status");
    const paymentId = await payments.insert(tx, {
      orderId: order.id,
      installmentDueId: due.id,
      provider: "bank_transfer",
      amount: due.amount,
      status: "pending_review",
      receiptFileId: file.id,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "payment.submit",
      entity: "payments",
      entityId: paymentId,
      after: { orderId: order.id, dueSeq: due.seq, amount: due.amount },
    });
    return { paymentId };
  });
}

/* ───────────── Approval (FR-063) ───────────── */

/**
 * Marks a payment approved inside an existing transaction: the due becomes paid, the order
 * moves to partially_paid/paid, and access is granted (first payment) or unlocked (later ones).
 */
export async function applyApprovedPayment(tx: Tx, paymentId: string, actorId: string, now = new Date()) {
  const payment = await payments.findForUpdate(tx, paymentId);
  if (!payment) throw new CommerceError("not_found");
  const order = (await orders.findForUpdate(tx, payment.orderId))!;
  if (payment.installmentDueId) await orders.markDuePaid(tx, payment.installmentDueId, now);
  const remaining = await orders.nextUnpaidDue(tx, order.id);
  const newStatus = remaining ? "partially_paid" : "paid";
  const firstPayment = order.status === "pending_payment";
  await orders.update(tx, order.id, { status: newStatus });
  // Money owed (RULE-008/009/010): teacher shares, marketer commission, referral credit.
  const marketer = order.marketerCodeId ? await orders.findMarketerCode(tx, order.marketerCodeId) : null;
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
    const product = await loadProduct(tx, order.productId);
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
    const payment = await payments.findForUpdate(tx, paymentId);
    if (!payment) throw new CommerceError("not_found");
    if (payment.status !== "pending_review") throw new CommerceError("wrong_status");
    await payments.update(tx, paymentId, { status: "approved", reviewedBy: actor.id, reviewedAt: new Date() });
    const result = await applyApprovedPayment(tx, paymentId, actor.id);
    await onPaymentApproved(tx, result.orderId, result.firstPayment);
    await auditRepository.insert(tx, {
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
  const text = rejectReasonInput.parse(reason);
  await db.transaction(async (tx) => {
    const payment = await payments.findForUpdate(tx, paymentId);
    if (!payment) throw new CommerceError("not_found");
    if (payment.status !== "pending_review") throw new CommerceError("wrong_status");
    await payments.update(tx, paymentId, {
      status: "rejected",
      reviewedBy: actor.id,
      reviewedAt: new Date(),
      rejectReason: text,
    });
    await onPaymentRejected(tx, payment.orderId, text);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "payment.reject",
      entity: "payments",
      entityId: paymentId,
      after: { reason: text },
    });
  });
}

/* ───────────── Manual activation (FR-066) ───────────── */

/** Grants a product without payment (e.g. paid on WhatsApp). Recorded as a zero-amount manual order. */
export async function manualActivate(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "commerce.manage");
  const data = manualInput.parse(input);
  return db.transaction(async (tx) => {
    if (!(await orders.userExists(tx, data.userId))) throw new CommerceError("not_found");
    const product = await loadProduct(tx, data.productId);
    if (!product) throw new CommerceError("not_found");
    const orderId = await orders.insert(tx, {
      userId: data.userId,
      productId: product.id,
      plan: "full",
      subtotal: product.priceHalalas,
      couponDiscount: product.priceHalalas,
      total: 0,
      status: "paid",
    });
    await payments.insert(tx, {
      orderId,
      provider: "manual",
      amount: 0,
      status: "approved",
      reviewedBy: actor.id,
      reviewedAt: new Date(),
    });
    await grantProductAccess(tx, { userId: data.userId, product, orderId, source: "manual", actorId: actor.id });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "enrollment.manual_activate",
      entity: "users",
      entityId: data.userId,
      after: { productId: product.id, orderId, reason: data.reason },
    });
    await onPaymentApproved(tx, orderId, true);
    return { orderId };
  });
}

/* ───────────── Reads ───────────── */

/** The student's orders with dues and payments (FR-074). */
export async function listMyOrders(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const rows = await orders.ordersOf(db, actor.id);
  const ids = rows.map((r) => r.order.id);
  const [dues, pays] = await Promise.all([orders.duesOf(db, ids), orders.paymentsOf(db, ids)]);
  return ordersMapper.toMyOrders(rows, dues, pays);
}

/** Admin payments inbox (pending first), with the student and the product. */
export async function listPaymentsForReview(
  db: Db,
  actor: Actor | null,
  status: "pending_review" | "approved" | "rejected" = "pending_review",
) {
  assertCan(actor, "commerce.manage");
  return payments.listForReview(db, status);
}
