import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Paymob (owner request 2026-11-16): an extra way to pay next to bank transfer, through Paymob's
 * hosted Unified Checkout (cards, mada, Apple Pay, wallets: whatever integration ids are configured).
 *
 * Flow: the server creates an *intention* for one installment due → the student is redirected to
 * Paymob's page → Paymob POSTs the processed transaction to our webhook. Only that webhook, verified
 * with the HMAC secret, approves a payment; the redirect back is informational only.
 *
 * Env: PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_HMAC_SECRET, PAYMOB_INTEGRATION_IDS (comma list),
 * PAYMOB_BASE_URL (default https://ksa.paymob.com; Egypt: https://accept.paymob.com).
 */

const baseUrl = () => (process.env.PAYMOB_BASE_URL ?? "https://ksa.paymob.com").replace(/\/$/, "");

export function paymobEnabled() {
  return Boolean(
    process.env.PAYMOB_SECRET_KEY &&
    process.env.PAYMOB_PUBLIC_KEY &&
    process.env.PAYMOB_HMAC_SECRET &&
    integrationIds().length,
  );
}

function integrationIds(): (number | string)[] {
  return (process.env.PAYMOB_INTEGRATION_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (/^\d+$/.test(s) ? Number(s) : s));
}

export type PaymobIntentionInput = {
  amountHalalas: number;
  currency: "SAR";
  /** Our reference, returned as `merchant_order_id` in the callback: "<orderId>:<dueId>". */
  reference: string;
  itemName: string;
  customer: { firstName: string; lastName: string; email: string; phone?: string | null };
  notificationUrl: string;
  redirectionUrl: string;
};

const intentionResponse = z.object({ client_secret: z.string().min(1), id: z.union([z.string(), z.number()]) });

/** Creates a payment intention and returns the hosted checkout URL for it. */
export async function createPaymobCheckout(input: PaymobIntentionInput, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`${baseUrl()}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amountHalalas,
      currency: input.currency,
      payment_methods: integrationIds(),
      items: [{ name: input.itemName.slice(0, 50), amount: input.amountHalalas, quantity: 1 }],
      billing_data: {
        first_name: input.customer.firstName || "NA",
        last_name: input.customer.lastName || "NA",
        email: input.customer.email,
        // Paymob requires a phone; we don't collect one at checkout.
        phone_number: input.customer.phone || "NA",
      },
      special_reference: input.reference,
      notification_url: input.notificationUrl,
      redirection_url: input.redirectionUrl,
    }),
  });
  if (!res.ok) throw new Error(`Paymob intention failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = intentionResponse.parse(await res.json());
  const url = `${baseUrl()}/unifiedcheckout/?publicKey=${encodeURIComponent(process.env.PAYMOB_PUBLIC_KEY!)}&clientSecret=${encodeURIComponent(data.client_secret)}`;
  return { url, intentionId: String(data.id) };
}

/** The part of Paymob's "transaction processed" callback we rely on (it sends more). */
export const paymobCallbackSchema = z.object({
  type: z.string(),
  obj: z
    .object({
      id: z.union([z.number(), z.string()]),
      amount_cents: z.number().int().nonnegative(),
      created_at: z.string(),
      currency: z.string(),
      error_occured: z.boolean(),
      has_parent_transaction: z.boolean(),
      integration_id: z.union([z.number(), z.string()]),
      is_3d_secure: z.boolean(),
      is_auth: z.boolean(),
      is_capture: z.boolean(),
      is_refunded: z.boolean(),
      is_standalone_payment: z.boolean(),
      is_voided: z.boolean(),
      owner: z.union([z.number(), z.string()]),
      pending: z.boolean(),
      success: z.boolean(),
      order: z.object({ id: z.union([z.number(), z.string()]), merchant_order_id: z.string().nullish() }).passthrough(),
      source_data: z
        .object({ pan: z.string().nullish(), sub_type: z.string().nullish(), type: z.string().nullish() })
        .passthrough(),
      special_reference: z.string().nullish(),
    })
    .passthrough(),
});
export type PaymobCallback = z.infer<typeof paymobCallbackSchema>;

/** The HMAC input: these values, in this order, concatenated with no separator (Paymob docs). */
export function paymobHmacString(obj: PaymobCallback["obj"]) {
  const v = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  return [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order.id,
    obj.owner,
    obj.pending,
    obj.source_data.pan,
    obj.source_data.sub_type,
    obj.source_data.type,
    obj.success,
  ]
    .map(v)
    .join("");
}

/** HMAC-SHA512 (hex) of the callback with our secret, compared in constant time. */
export function verifyPaymobHmac(
  obj: PaymobCallback["obj"],
  received: string | null,
  secret = process.env.PAYMOB_HMAC_SECRET,
) {
  if (!secret || !received) return false;
  const expected = createHmac("sha512", secret).update(paymobHmacString(obj)).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(received.toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Our reference sent as `special_reference`, read back from the callback: an installment due
 * ("<order>:<due>[:<ts>]") or a wallet top-up ("topup:<id>").
 */
export type PaymobRef = { kind: "due"; orderId: string; dueId: string } | { kind: "topup"; topupId: string };

export function paymobReference(obj: PaymobCallback["obj"]): PaymobRef | null {
  const ref = obj.order.merchant_order_id ?? obj.special_reference ?? "";
  const topup = /^topup:([0-9a-f-]{36})$/.exec(ref);
  if (topup) return { kind: "topup", topupId: topup[1] };
  const due = /^([0-9a-f-]{36}):([0-9a-f-]{36})(?::\d+)?$/.exec(ref);
  return due ? { kind: "due", orderId: due[1], dueId: due[2] } : null;
}

/** The site's public address (callbacks and return pages). */
export function appBaseUrl() {
  return (process.env.BETTER_AUTH_URL ?? process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
