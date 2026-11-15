import { z } from "zod";
import type { Db } from "@/server/db/client";
import { assertCan, type Actor } from "@/server/common/permissions";
import { auditRepository } from "@/server/common/audit.repository";
import {
  installmentsRepository as repo,
  type DueStatus,
} from "@/server/modules/commerce/repository/installments.repository";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import { unlockOrderEnrollments } from "@/server/modules/commerce/service/enrollments.service";

/** Admin tools for installments (FR-067): unlock with a reason, move a due date, waive a due. */

const reason = z.string().trim().min(3).max(500);
const dateInput = z.coerce.date();

export async function adminUnlockOrder(db: Db, actor: Actor | null, orderId: string, why: unknown) {
  assertCan(actor, "commerce.manage");
  const text = reason.parse(why);
  return db.transaction(async (tx) => unlockOrderEnrollments(tx, orderId, actor.id, `admin: ${text}`));
}

export async function extendDue(db: Db, actor: Actor | null, dueId: string, newDate: unknown, why: unknown) {
  assertCan(actor, "commerce.manage");
  const date = dateInput.parse(newDate);
  const text = reason.parse(why);
  await db.transaction(async (tx) => {
    const due = await repo.findForUpdate(tx, dueId);
    if (!due) throw new CommerceError("not_found");
    if (due.status === "paid" || due.status === "waived") throw new CommerceError("wrong_status");
    const status: DueStatus = date.getTime() > Date.now() ? "upcoming" : due.status === "overdue" ? "due" : due.status;
    await repo.update(tx, dueId, { dueAt: date, status, reminded3dAt: null, reminded1dAt: null });
    if (due.status === "overdue") await unlockOrderEnrollments(tx, due.orderId, actor.id, `due extended: ${text}`);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "installment.extend",
      entity: "orders",
      entityId: due.orderId,
      before: { dueAt: due.dueAt, status: due.status },
      after: { dueAt: date, status, reason: text },
    });
  });
}

export async function waiveDue(db: Db, actor: Actor | null, dueId: string, why: unknown) {
  assertCan(actor, "commerce.manage");
  const text = reason.parse(why);
  await db.transaction(async (tx) => {
    const due = await repo.findForUpdate(tx, dueId);
    if (!due) throw new CommerceError("not_found");
    if (due.status === "paid" || due.status === "waived") throw new CommerceError("wrong_status");
    await repo.update(tx, dueId, { status: "waived" });
    if (!(await repo.hasOpenDues(tx, due.orderId))) await repo.markOrderPaid(tx, due.orderId);
    await unlockOrderEnrollments(tx, due.orderId, actor.id, `due waived: ${text}`);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "installment.waive",
      entity: "orders",
      entityId: due.orderId,
      after: { dueId, seq: due.seq, amount: due.amount, reason: text },
    });
  });
}

/** Overdue / due-soon list for admins (FR-105). */
export async function listInstallments(
  db: Db,
  actor: Actor | null,
  statuses: ("due" | "overdue" | "upcoming")[] = ["overdue", "due"],
) {
  assertCan(actor, "commerce.manage");
  return repo.listWithStudent(db, statuses);
}
