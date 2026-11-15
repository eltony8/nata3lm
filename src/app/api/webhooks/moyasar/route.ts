import { connection } from "next/server";
import { handleMoyasarWebhook } from "@/server/modules/commerce/controller/webhooks.handlers";

/** Moyasar webhook endpoint. Request-time only; the body is verified by its secret token. */
export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const outcome = await handleMoyasarWebhook(body);
  return new Response(outcome.body, { status: outcome.status });
}
