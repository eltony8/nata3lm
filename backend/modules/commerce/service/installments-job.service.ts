import type { Db } from "@/server/db/client";
import { auditRepository } from "@/server/common/audit.repository";
import { installmentsRepository as repo } from "@/server/modules/commerce/repository/installments.repository";
import { getSetting } from "@/server/modules/settings/service/settings.service";
import {
  onEnrollmentLocked,
  onInstallmentReminder,
} from "@/server/modules/notifications/service/notify-events.service";

/**
 * Daily installment job (RULE-007), idempotent: running it twice on the same day changes nothing
 * the second time. Reminders 3 days and 1 day before the due date; dues become `due` on their date
 * and `overdue` after the grace period, which locks the order's enrollments.
 * Students get in-app, email and push notifications through the notifications service (FR-093).
 */
const DAY = 24 * 60 * 60 * 1000;

export type InstallmentJobResult = { reminded3d: number; reminded1d: number; markedDue: number; locked: number };

export async function runInstallmentsJob(db: Db, now = new Date()): Promise<InstallmentJobResult> {
  const result: InstallmentJobResult = { reminded3d: 0, reminded1d: 0, markedDue: 0, locked: 0 };

  // 1) Reminders (only for orders still being paid).
  for (const [days, step, key] of [
    [3, "3d", "reminded3d"],
    [1, "1d", "reminded1d"],
  ] as const) {
    const rows = await repo.toRemind(db, step, new Date(now.getTime() + days * DAY));
    for (const { due, user, product } of rows) {
      // Claim first so a parallel run can't send twice.
      if (!(await repo.claimReminder(db, due.id, step, now))) continue;
      await onInstallmentReminder(db, { userId: user.id, product, seq: due.seq, amount: due.amount, dueAt: due.dueAt });
      result[key]++;
    }
  }

  // 2) Upcoming → due on the due date.
  result.markedDue = await repo.markDue(db, now);

  // 3) Due + grace passed → overdue, and the order's enrollments lock.
  const grace = await getSetting(db, "installment_grace_days");
  for (const due of await repo.pastGrace(db, new Date(now.getTime() - grace * DAY))) {
    await db.transaction(async (tx) => {
      if (!(await repo.claimOverdue(tx, due.id))) return;
      const locked = await repo.lockOrderEnrollments(tx, due.orderId, `installment_overdue:${due.seq}`);
      await auditRepository.insert(tx, {
        actorId: "system",
        action: "installment.overdue",
        entity: "orders",
        entityId: due.orderId,
        after: { dueId: due.id, seq: due.seq, lockedEnrollments: locked },
      });
      if (locked.length) await onEnrollmentLocked(tx, due.orderId, due.seq);
      result.locked += locked.length;
    });
  }
  return result;
}

/** Active enrollments past their end date become `expired` (RULE-004). Idempotent. */
export async function expireEnrollments(db: Db, now = new Date()) {
  const ids = await repo.expireEnrollments(db, now);
  if (ids.length)
    await auditRepository.insert(db, {
      actorId: "system",
      action: "enrollment.expire",
      entity: "enrollments",
      after: { count: ids.length, ids: ids.slice(0, 200) },
    });
  return ids.length;
}

/** Admin tools for installments (FR-067): unlock with a reason, move a due date, waive a due. */
export { adminUnlockOrder, extendDue, waiveDue } from "@/server/modules/commerce/service/installments-admin.service";
