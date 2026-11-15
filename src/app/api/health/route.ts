import { connection, NextResponse } from "next/server";
import { checkDatabase } from "@/server/modules/settings/controller/health.queries";

/**
 * Liveness + readiness for the host's health check and uptime monitors: 200 when the app can
 * reach Postgres within 2 s, 503 otherwise. No secrets or internals in the body.
 */
export async function GET() {
  await connection(); // always at request time, never prerendered
  const started = Date.now();
  try {
    await Promise.race([
      checkDatabase(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2000)),
    ]);
    return NextResponse.json(
      { status: "ok", db: "ok", ms: Date.now() - started, version: process.env.GIT_SHA ?? "dev" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "error", db: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
