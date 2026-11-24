import type { Db } from "@/server/db/client";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  appBaseUrl,
  createPaymobCheckout,
  paymobCallbackSchema,
  paymobEnabled,
  paymobReference,
  verifyPaymobHmac,
} from "@/server/integrations/payments/paymob";
import { ordersRepository } from "@/server/modules/commerce/repository/orders.repository";
import { usersRepository } from "@/server/modules/users/repository/users.repository";
import { confirmPaymobTopup } from "@/server/modules/commerce/service/wallet.service";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import { auditRepository } from "@/server/common/audit.repository";
import { paymentsRepository as repo } from "@/server/modules/commerce/repository/payments.repository";
import {
  createMoyasarInvoice,
  moyasarEnabled,
  moyasarWebhookSchema,
  verifyMoyasarSecret,
} from "@/server/integrations/payments/moyasar";
import { onPaymentApproved } from "@/server/modules/notifications/service/notify-events.service";
import { applyApprovedPayment } from "@/server/modules/commerce/service/orders.service";

export type WebhookOutcome =
  { status: 401 | 400; body: string } | { status: 200; body: "ignored" | "duplicate" | "applied" | "rejected" };

/**
 * Moyasar webhook (FR-073). Order of checks: secret → shape → event type → idempotency by the
 * provider payment id → the due belongs to the order and is unpaid → the amount and currency match
 * exactly. Only then is the payment approved through the same path as a manual approval.
 */
export async function handleMoyasarWebhook(db: Db, body: unknown): Promise<WebhookOutcome> {
  const token = (body as { secret_token?: unknown } | null)?.secret_token;
  if (typeof token !== "string" || !verifyMoyasarSecret(token)) return { status: 401, body: "bad secret" };
  const parsed = moyasarWebhookSchema.safeParse(body);
  if (!parsed.success) return { status: 400, body: "bad payload" };
  const event = parsed.data;
  if (event.type !== "payment_paid" || event.data.status !== "paid") return { status: 200, body: "ignored" };

  return db.transaction(async (tx) => {
    if (await repo.findByProviderRef(tx, event.data.id)) return { status: 200, body: "duplicate" } as const;

    const due = await repo.findOpenDue(tx, event.data.metadata.due_id, event.data.metadata.order_id);
    const valid = due && event.data.currency === "SAR" && event.data.amount === due.due.amount;
    const paymentId = await repo.insert(tx, {
      orderId: event.data.metadata.order_id,
      installmentDueId: event.data.metadata.due_id,
      provider: "moyasar",
      amount: event.data.amount,
      feeHalalas: event.data.fee ?? 0,
      status: valid ? "approved" : "rejected",
      providerRef: event.data.id,
      reviewedAt: new Date(),
      rejectReason: valid ? null : "amount, currency or installment mismatch",
    });
    await auditRepository.insert(tx, {
      actorId: "moyasar",
      action: valid ? "payment.gateway_approved" : "payment.gateway_rejected",
      entity: "payments",
      entityId: paymentId,
      after: { providerRef: event.data.id, amount: event.data.amount, currency: event.data.currency },
    });
    if (!valid) return { status: 200, body: "rejected" } as const;
    const result = await applyApprovedPayment(tx, paymentId, "moyasar");
    await onPaymentApproved(tx, result.orderId, result.firstPayment);
    return { status: 200, body: "applied" } as const;
  });
}

/**
 * Starts a Moyasar payment session (invoice) for the order's next unpaid installment.
 * Returns the hosted payment URL.
 */
export async function startMoyasarPayment(
  db: Db,
  actor: Actor | null,
  orderId: string,
  locale: "ar" | "en",
  createInvoice = createMoyasarInvoice,
) {
  if (!actor) throw new ForbiddenError("self");
  if (!moyasarEnabled()) throw new CommerceError("inactive");
  const row = await ordersRepository.findWithProduct(db, orderId);
  if (!row || row.order.userId !== actor.id) throw new CommerceError("not_found");
  if (row.order.status !== "pending_payment" && row.order.status !== "partially_paid")
    throw new CommerceError("wrong_status");
  const due = await ordersRepository.nextUnpaidDue(db, orderId);
  if (!due || due.amount <= 0) throw new CommerceError("wrong_status");
  if (await repo.hasPendingForDue(db, due.id)) throw new CommerceError("wrong_status");

  const description = locale === "ar" ? row.product.titleAr : row.product.titleEn;
  const { url, id: invoiceId } = await createInvoice({
    amountHalalas: due.amount,
    currency: "SAR",
    description,
    callbackUrl: `${appBaseUrl()}/${locale}/app/payments?paid=moyasar`,
    metadata: { order_id: orderId, due_id: due.id },
  });

  await auditRepository.insert(db, {
    actorId: actor.id,
    action: "payment.moyasar_started",
    entity: "orders",
    entityId: orderId,
    after: { dueId: due.id, amount: due.amount, invoiceId },
  });

  return { url };
}

export const moyasarAvailable = () => moyasarEnabled();

/* ───────────── Paymob (owner request 2026-11-16) ───────────── */

/**
 * Starts a Paymob card payment for the order's next unpaid installment (or the full amount) and
 * returns the hosted checkout URL. Nothing is approved here: only the verified webhook approves.
 */
export async function startPaymobPayment(
  db: Db,
  actor: Actor | null,
  orderId: string,
  locale: "ar" | "en",
  createCheckout = createPaymobCheckout,
) {
  if (!actor) throw new ForbiddenError("self");
  if (!paymobEnabled()) throw new CommerceError("inactive");
  const row = await ordersRepository.findWithProduct(db, orderId);
  if (!row || row.order.userId !== actor.id) throw new CommerceError("not_found");
  if (row.order.status !== "pending_payment" && row.order.status !== "partially_paid")
    throw new CommerceError("wrong_status");
  const due = await ordersRepository.nextUnpaidDue(db, orderId);
  if (!due || due.amount <= 0) throw new CommerceError("wrong_status");
  if (await repo.hasPendingForDue(db, due.id)) throw new CommerceError("wrong_status");
  const user = await usersRepository.findById(db, actor.id);
  const [firstName, ...rest] = (user?.name ?? "").trim().split(/\s+/);
  const { url, intentionId } = await createCheckout({
    amountHalalas: due.amount,
    currency: "SAR",
    // A fresh suffix lets the student retry; the webhook only needs the order and the due.
    reference: `${orderId}:${due.id}:${Date.now()}`,
    itemName: locale === "ar" ? row.product.titleAr : row.product.titleEn,
    customer: { firstName: firstName ?? "", lastName: rest.join(" "), email: user?.email ?? "" },
    notificationUrl: `${appBaseUrl()}/api/webhooks/paymob`,
    redirectionUrl: `${appBaseUrl()}/${locale}/app/payments?paid=paymob`,
  });
  await auditRepository.insert(db, {
    actorId: actor.id,
    action: "payment.paymob_started",
    entity: "orders",
    entityId: orderId,
    after: { dueId: due.id, amount: due.amount, intentionId },
  });
  return { url };
}

/**
 * Paymob "transaction processed" webhook. Order of checks: HMAC → shape → only successful, captured,
 * not refunded/voided/pending transactions → idempotency by the Paymob transaction id → the due belongs
 * to the order and is unpaid → amount and currency match exactly. Then the same approval path as a
 * manual approval (access, ledger, loyalty, notification).
 */
export async function handlePaymobWebhook(db: Db, body: unknown, hmac: string | null): Promise<WebhookOutcome> {
  const parsed = paymobCallbackSchema.safeParse(body);
  if (!parsed.success) return { status: 400, body: "bad payload" };
  const { obj } = parsed.data;
  if (!verifyPaymobHmac(obj, hmac)) return { status: 401, body: "bad hmac" };
  if (parsed.data.type !== "TRANSACTION") return { status: 200, body: "ignored" };
  if (!obj.success || obj.pending || obj.is_refunded || obj.is_voided || obj.error_occured)
    return { status: 200, body: "ignored" };
  const ref = paymobReference(obj);
  if (!ref) return { status: 200, body: "ignored" };
  const providerRef = `paymob:${obj.id}`;

  if (ref.kind === "topup")
    return db.transaction(async (tx) => {
      const outcome = await confirmPaymobTopup(tx, ref.topupId, obj.amount_cents, obj.currency, providerRef);
      return { status: 200, body: outcome } as const;
    });

  return db.transaction(async (tx) => {
    if (await repo.findByProviderRef(tx, providerRef)) return { status: 200, body: "duplicate" } as const;
    const due = await repo.findOpenDue(tx, ref.dueId, ref.orderId);
    const valid = Boolean(due) && obj.currency === "SAR" && obj.amount_cents === due!.due.amount;
    const paymentId = await repo.insert(tx, {
      orderId: ref.orderId,
      installmentDueId: ref.dueId,
      provider: "paymob",
      amount: obj.amount_cents,
      status: valid ? "approved" : "rejected",
      providerRef,
      reviewedAt: new Date(),
      rejectReason: valid ? null : "amount, currency or installment mismatch",
    });
    await auditRepository.insert(tx, {
      actorId: "paymob",
      action: valid ? "payment.gateway_approved" : "payment.gateway_rejected",
      entity: "payments",
      entityId: paymentId,
      after: { providerRef, amount: obj.amount_cents, currency: obj.currency },
    });
    if (!valid) return { status: 200, body: "rejected" } as const;
    const result = await applyApprovedPayment(tx, paymentId, "paymob");
    await onPaymentApproved(tx, result.orderId, result.firstPayment);
    return { status: 200, body: "applied" } as const;
  });
}

export const paymobAvailable = () => paymobEnabled();
