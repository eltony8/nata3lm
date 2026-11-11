import { and, eq, inArray, isNull, lte } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { auditLog, enrollments, installmentDues, orders, products, users } from "@/server/db/schema";
import { isLocale } from "@/i18n/config";
import { sendEmail } from "@/server/integrations/email";
import { formatSar } from "@/lib/money";
import { getSetting } from "./settings";

/**
 * Daily installment job (RULE-007), idempotent: running it twice on the same day changes nothing
 * the second time. Reminders 3 days and 1 day before the due date; dues become `due` on their date
 * and `overdue` after the grace period, which locks the order's enrollments.
 * In-app and push notifications are added by the notifications service (S9).
 */
const DAY = 24 * 60 * 60 * 1000;

export type InstallmentJobResult = { reminded3d: number; reminded1d: number; markedDue: number; locked: number };

export async function runInstallmentsJob(db: Db, now = new Date()): Promise<InstallmentJobResult> {
  const result: InstallmentJobResult = { reminded3d: 0, reminded1d: 0, markedDue: 0, locked: 0 };

  // 1) Reminders (only for orders still being paid).
  for (const [days, column, key] of [
    [3, installmentDues.reminded3dAt, "reminded3d"],
    [1, installmentDues.reminded1dAt, "reminded1d"],
  ] as const) {
    const rows = await db
      .select({ due: installmentDues, order: orders, user: users, product: products })
      .from(installmentDues)
      .innerJoin(orders, eq(orders.id, installmentDues.orderId))
      .innerJoin(users, eq(users.id, orders.userId))
      .innerJoin(products, eq(products.id, orders.productId))
      .where(
        and(
          eq(installmentDues.status, "upcoming"),
          eq(orders.status, "partially_paid"),
          isNull(column),
          lte(installmentDues.dueAt, new Date(now.getTime() + days * DAY)),
        ),
      );
    for (const { due, user, product } of rows) {
      // Claim first so a parallel run can't send twice.
      const claimed = await db
        .update(installmentDues)
        .set(key === "reminded3d" ? { reminded3dAt: now } : { reminded1dAt: now })
        .where(and(eq(installmentDues.id, due.id), isNull(column)))
        .returning({ id: installmentDues.id });
      if (!claimed.length) continue;
      const locale = isLocale(user.locale) ? user.locale : "ar";
      const title = locale === "ar" ? product.titleAr : product.titleEn;
      const amount = formatSar(due.amount, locale);
      const date = due.dueAt.toISOString().slice(0, 10);
      await sendEmail(db, {
        to: user.email,
        kind: "installment_reminder",
        subject:
          locale === "ar" ? `تذكير: القسط ${due.seq} من ${title}` : `Reminder: installment ${due.seq} of ${title}`,
        text:
          locale === "ar"
            ? `القسط رقم ${due.seq} (${amount}) معاده ${date}. ادفعه من صفحة مدفوعاتي عشان المادة ماتتقفلش.`
            : `Installment ${due.seq} (${amount}) is due on ${date}. Pay it from My payments so the subject stays open.`,
        html: `<p dir="${locale === "ar" ? "rtl" : "ltr"}">${locale === "ar" ? `القسط رقم ${due.seq} (${amount}) معاده ${date}.` : `Installment ${due.seq} (${amount}) is due on ${date}.`}</p>`,
      });
      result[key]++;
    }
  }

  // 2) Upcoming → due on the due date.
  const markedDue = await db
    .update(installmentDues)
    .set({ status: "due" })
    .where(and(eq(installmentDues.status, "upcoming"), lte(installmentDues.dueAt, now)))
    .returning({ id: installmentDues.id });
  result.markedDue = markedDue.length;

  // 3) Due + grace passed → overdue, and the order's enrollments lock.
  const grace = await getSetting(db, "installment_grace_days");
  const overdue = await db
    .select({ due: installmentDues })
    .from(installmentDues)
    .innerJoin(orders, eq(orders.id, installmentDues.orderId))
    .where(
      and(
        eq(installmentDues.status, "due"),
        inArray(orders.status, ["partially_paid", "pending_payment"]),
        lte(installmentDues.dueAt, new Date(now.getTime() - grace * DAY)),
      ),
    );
  for (const { due } of overdue) {
    await db.transaction(async (tx) => {
      const claimed = await tx
        .update(installmentDues)
        .set({ status: "overdue" })
        .where(and(eq(installmentDues.id, due.id), eq(installmentDues.status, "due")))
        .returning({ id: installmentDues.id });
      if (!claimed.length) return;
      const locked = await tx
        .update(enrollments)
        .set({ status: "locked", lockReason: `installment_overdue:${due.seq}` })
        .where(and(eq(enrollments.orderId, due.orderId), eq(enrollments.status, "active")))
        .returning({ id: enrollments.id });
      await tx.insert(auditLog).values({
        actorId: "system",
        action: "installment.overdue",
        entity: "orders",
        entityId: due.orderId,
        after: { dueId: due.id, seq: due.seq, lockedEnrollments: locked.map((l) => l.id) },
      });
      result.locked += locked.length;
    });
  }
  return result;
}

/** Active enrollments past their end date become `expired` (RULE-004). Idempotent. */
export async function expireEnrollments(db: Db, now = new Date()) {
  const rows = await db
    .update(enrollments)
    .set({ status: "expired" })
    .where(and(eq(enrollments.status, "active"), lte(enrollments.endsAt, now)))
    .returning({ id: enrollments.id, userId: enrollments.userId });
  if (rows.length)
    await db.insert(auditLog).values({
      actorId: "system",
      action: "enrollment.expire",
      entity: "enrollments",
      after: { count: rows.length, ids: rows.slice(0, 200).map((r) => r.id) },
    });
  return rows.length;
}

/** Admin tools for installments (FR-067): unlock with a reason, move a due date, waive a due. */
export { adminUnlockOrder, extendDue, waiveDue } from "./installments-admin";
