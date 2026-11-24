import "server-only";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Moyasar (FR-073, ADR-012): test mode only until the owner has a Saudi legal entity.
 * The browser pays with Moyasar's hosted form using the publishable key; the server trusts only
 * the webhook (verified secret token) and re-checks the amount against the installment due.
 */
export function moyasarEnabled() {
  return Boolean(process.env.MOYASAR_PUBLISHABLE_KEY && process.env.MOYASAR_WEBHOOK_SECRET);
}

export function moyasarPublicConfig() {
  return moyasarEnabled() ? { publishableKey: process.env.MOYASAR_PUBLISHABLE_KEY! } : null;
}

/** Shape of the webhook body we rely on (Moyasar sends more fields). Amounts are in halalas. */
export const moyasarWebhookSchema = z.object({
  id: z.string().min(1),
  type: z.string(),
  secret_token: z.string().min(1),
  data: z.object({
    id: z.string().min(1),
    status: z.string(),
    amount: z.number().int().nonnegative(),
    currency: z.string(),
    fee: z.number().int().nonnegative().optional(),
    metadata: z.object({ order_id: z.string().min(1), due_id: z.string().min(1) }).passthrough(),
  }),
});
export type MoyasarWebhook = z.infer<typeof moyasarWebhookSchema>;

export function verifyMoyasarSecret(token: string) {
  const expected = process.env.MOYASAR_WEBHOOK_SECRET;
  if (!expected) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Creates a hosted invoice with Moyasar (cards, mada, Apple Pay).
 * The student is redirected to Moyasar's hosted payment page.
 */
export async function createMoyasarInvoice(input: {
  amountHalalas: number;
  currency: string;
  description: string;
  callbackUrl: string;
  metadata: { order_id: string; due_id: string };
}): Promise<{ id: string; url: string }> {
  const secretKey = process.env.MOYASAR_SECRET_KEY || process.env.MOYASAR_PUBLISHABLE_KEY;
  if (!secretKey) throw new Error("MOYASAR_SECRET_KEY is not set");

  const res = await fetch("https://api.moyasar.com/v1/invoices", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(secretKey + ":").toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountHalalas,
      currency: input.currency,
      description: input.description,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Moyasar invoice error (${res.status}): ${errorText}`);
  }

  const data = (await res.json()) as { id: string; url: string };
  return { id: data.id, url: data.url };
}
