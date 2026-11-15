import { connection } from "next/server";
import { db } from "@/server/db/client";
import { handleMoyasarWebhook } from "@/server/services/gateway.service";

/** Moyasar webhook endpoint. Request-time only; the body is verified by its secret token. */
export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const outcome = await handleMoyasarWebhook(db(), body);
  return new Response(outcome.body, { status: outcome.status });
}
