import { connection } from "next/server";
import { handlePaymobWebhook } from "@/server/modules/commerce/controller/webhooks.handlers";

/** Paymob "transaction processed" webhook. Request-time only; verified by the `hmac` query parameter. */
export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const hmac = new URL(request.url).searchParams.get("hmac");
  const outcome = await handlePaymobWebhook(body, hmac);
  return new Response(outcome.body, { status: outcome.status });
}
