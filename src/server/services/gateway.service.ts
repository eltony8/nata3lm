import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { auditLog, installmentDues, orders, payments } from "@/server/db/schema";
import { moyasarWebhookSchema, verifyMoyasarSecret } from "@/server/integrations/payments/moyasar";
import { onPaymentApproved } from "./notify-events.service";
import { applyApprovedPayment } from "./orders.service";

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
    const [existing] = await tx
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.providerRef, event.data.id));
    if (existing) return { status: 200, body: "duplicate" } as const;

    const [due] = await tx
      .select({ due: installmentDues, order: orders })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .where(
        and(
          eq(installmentDues.id, event.data.metadata.due_id),
          eq(installmentDues.orderId, event.data.metadata.order_id),
          inArray(installmentDues.status, ["upcoming", "due", "overdue"]),
        ),
      );
    const valid = due && event.data.currency === "SAR" && event.data.amount === due.due.amount;
    const [payment] = await tx
      .insert(payments)
      .values({
        orderId: event.data.metadata.order_id,
        installmentDueId: event.data.metadata.due_id,
        provider: "moyasar",
        amount: event.data.amount,
        feeHalalas: event.data.fee ?? 0,
        status: valid ? "approved" : "rejected",
        providerRef: event.data.id,
        reviewedAt: new Date(),
        rejectReason: valid ? null : "amount, currency or installment mismatch",
      })
      .returning({ id: payments.id });
    await tx.insert(auditLog).values({
      actorId: "moyasar",
      action: valid ? "payment.gateway_approved" : "payment.gateway_rejected",
      entity: "payments",
      entityId: payment.id,
      after: { providerRef: event.data.id, amount: event.data.amount, currency: event.data.currency },
    });
    if (!valid) return { status: 200, body: "rejected" } as const;
    const result = await applyApprovedPayment(tx, payment.id, "moyasar");
    await onPaymentApproved(tx, result.orderId, result.firstPayment);
    return { status: 200, body: "applied" } as const;
  });
}
