/**
 * Background worker (ADR-010): a second process of the same codebase, run with `pnpm worker`.
 * Schedules are stored in Postgres by pg-boss, so restarts and multiple instances don't double-run.
 * Every handler is idempotent (safe to retry).
 */
import PgBoss from "pg-boss";
import { createDb } from "@/server/db/client";
import { expireEnrollments, runInstallmentsJob } from "@/server/modules/commerce/service/installments-job.service";
import { autoSubmitExpired } from "@/server/modules/assessments/service/assessments.service";
import { deliverPending } from "@/server/modules/notifications/service/notifications.service";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Production sets env vars directly.
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

export const JOBS = {
  installments: "installments.daily",
  expire: "enrollments.expire",
  autosubmit: "exams.autosubmit",
  deliver: "notifications.deliver",
} as const;

const TZ = "Asia/Riyadh";

async function main() {
  const db = createDb(url!);
  const boss = new PgBoss({ connectionString: url, schema: "pgboss" });
  boss.on("error", (error) => console.error("[worker] pg-boss error", error));
  await boss.start();

  for (const name of Object.values(JOBS)) await boss.createQueue(name);
  await boss.schedule(JOBS.installments, "0 6 * * *", {}, { tz: TZ });
  await boss.schedule(JOBS.expire, "15 0 * * *", {}, { tz: TZ });
  await boss.schedule(JOBS.autosubmit, "* * * * *", {}, { tz: TZ });
  await boss.schedule(JOBS.deliver, "* * * * *", {}, { tz: TZ });

  await boss.work(JOBS.installments, async () => {
    const result = await runInstallmentsJob(db);
    console.info("[worker] installments", result);
  });
  await boss.work(JOBS.expire, async () => {
    const expired = await expireEnrollments(db);
    console.info("[worker] expired enrollments", expired);
  });

  await boss.work(JOBS.autosubmit, async () => {
    const n = await autoSubmitExpired(db);
    if (n) console.info("[worker] auto-submitted attempts", n);
  });

  // Email + push for new notifications. Loops while full batches come back, so a broadcast drains in one run.
  await boss.work(JOBS.deliver, async () => {
    for (let i = 0; i < 50; i++) {
      const r = await deliverPending(db, { limit: 200 });
      if (r.emails || r.pushes || r.failed) console.info("[worker] notifications", r);
      if (r.emails + r.pushes + r.skipped + r.failed < 200) break;
    }
  });

  console.info("[worker] started");
  const stop = async () => {
    console.info("[worker] stopping");
    await boss.stop({ graceful: true, timeout: 30_000 });
    await db.$client.end();
    process.exit(0);
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

main().catch((error) => {
  console.error("[worker] fatal", error);
  process.exit(1);
});
