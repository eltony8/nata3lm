import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, installmentDues, orders, products, users } from "@/server/db/schema";
import { assertCan, type Actor } from "@/server/permissions";
import { CommerceError } from "./commerce-errors.service";
import { unlockOrderEnrollments } from "./enrollments.service";

const reason = z.string().trim().min(3).max(500);

export async function adminUnlockOrder(db: Db, actor: Actor | null, orderId: string, why: unknown) {
  assertCan(actor, "commerce.manage");
  const text = reason.parse(why);
  return db.transaction(async (tx) => unlockOrderEnrollments(tx, orderId, actor.id, `admin: ${text}`));
}

export async function extendDue(db: Db, actor: Actor | null, dueId: string, newDate: unknown, why: unknown) {
  assertCan(actor, "commerce.manage");
  const date = z.coerce.date().parse(newDate);
  const text = reason.parse(why);
  await db.transaction(async (tx) => {
    const [due] = await tx.select().from(installmentDues).where(eq(installmentDues.id, dueId)).for("update");
    if (!due) throw new CommerceError("not_found");
    if (due.status === "paid" || due.status === "waived") throw new CommerceError("wrong_status");
    const status = date.getTime() > Date.now() ? "upcoming" : due.status === "overdue" ? "due" : due.status;
    await tx
      .update(installmentDues)
      .set({ dueAt: date, status, reminded3dAt: null, reminded1dAt: null })
      .where(eq(installmentDues.id, dueId));
    if (due.status === "overdue") await unlockOrderEnrollments(tx, due.orderId, actor.id, `due extended: ${text}`);
    await tx.insert(auditLog).values({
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
    const [due] = await tx.select().from(installmentDues).where(eq(installmentDues.id, dueId)).for("update");
    if (!due) throw new CommerceError("not_found");
    if (due.status === "paid" || due.status === "waived") throw new CommerceError("wrong_status");
    await tx.update(installmentDues).set({ status: "waived" }).where(eq(installmentDues.id, dueId));
    const open = await tx
      .select({ id: installmentDues.id })
      .from(installmentDues)
      .where(
        and(eq(installmentDues.orderId, due.orderId), inArray(installmentDues.status, ["upcoming", "due", "overdue"])),
      );
    if (!open.length) await tx.update(orders).set({ status: "paid" }).where(eq(orders.id, due.orderId));
    await unlockOrderEnrollments(tx, due.orderId, actor.id, `due waived: ${text}`);
    await tx.insert(auditLog).values({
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
  return db
    .select({
      dueId: installmentDues.id,
      seq: installmentDues.seq,
      amount: installmentDues.amount,
      dueAt: installmentDues.dueAt,
      status: installmentDues.status,
      orderId: orders.id,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      productTitleAr: products.titleAr,
      productTitleEn: products.titleEn,
    })
    .from(installmentDues)
    .innerJoin(orders, eq(orders.id, installmentDues.orderId))
    .innerJoin(users, eq(users.id, orders.userId))
    .innerJoin(products, eq(products.id, orders.productId))
    .where(inArray(installmentDues.status, statuses))
    .orderBy(asc(installmentDues.dueAt))
    .limit(500);
}
