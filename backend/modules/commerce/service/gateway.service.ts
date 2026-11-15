import type { Db } from "@/server/db/client";
import { auditRepository } from "@/server/common/audit.repository";
import { paymentsRepository as repo } from "@/server/modules/commerce/repository/payments.repository";
import { moyasarWebhookSchema, verifyMoyasarSecret } from "@/server/integrations/payments/moyasar";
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
