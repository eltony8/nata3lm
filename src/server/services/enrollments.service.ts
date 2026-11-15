import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { auditLog, courses, enrollments } from "@/server/db/schema";
import type { ProductWithItems } from "./products.service";
import { onEnrollmentUnlocked } from "./notify-events.service";
import { getSetting } from "./settings.service";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

/** When access from this product ends (RULE-004): term → course term end + grace; others → never. */
export async function endsAtFor(db: DbOrTx, product: ProductWithItems & {}, courseId: string): Promise<Date | null> {
  if (product.type !== "term") return null;
  const [course] = await db.select({ termEndsAt: courses.termEndsAt }).from(courses).where(eq(courses.id, courseId));
  if (!course?.termEndsAt) return null;
  const grace = await getSetting(db as Db, "term_grace_days");
  return new Date(course.termEndsAt.getTime() + grace * 24 * 60 * 60 * 1000);
}

/**
 * Grants (or re-activates) access for every item of a product. One active enrollment per
 * (user, course, lesson scope): an existing one is extended to the later end date instead of duplicated.
 */
export async function grantProductAccess(
  tx: Tx,
  input: {
    userId: string;
    product: ProductWithItems & {};
    orderId: string | null;
    source: "order" | "code" | "manual" | "bundle";
    actorId: string;
  },
) {
  const granted: string[] = [];
  for (const item of input.product.items) {
    const endsAt = await endsAtFor(tx, input.product, item.courseId);
    const scope = item.lessonId ? eq(enrollments.lessonId, item.lessonId) : isNull(enrollments.lessonId);
    const [existing] = await tx
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, input.userId), eq(enrollments.courseId, item.courseId), scope))
      .orderBy(enrollments.createdAt)
      .limit(1);
    if (existing && (existing.status === "active" || existing.status === "locked" || existing.status === "expired")) {
      const later =
        existing.endsAt === null || endsAt === null
          ? null
          : new Date(Math.max(existing.endsAt.getTime(), endsAt.getTime()));
      await tx
        .update(enrollments)
        .set({ status: "active", lockReason: null, endsAt: later, orderId: input.orderId ?? existing.orderId })
        .where(eq(enrollments.id, existing.id));
      granted.push(existing.id);
    } else {
      const [row] = await tx
        .insert(enrollments)
        .values({
          userId: input.userId,
          courseId: item.courseId,
          lessonId: item.lessonId,
          source: input.product.type === "bundle" ? "bundle" : input.source,
          orderId: input.orderId,
          endsAt,
        })
        .returning({ id: enrollments.id });
      granted.push(row.id);
    }
  }
  await tx.insert(auditLog).values({
    actorId: input.actorId,
    action: "enrollment.grant",
    entity: "users",
    entityId: input.userId,
    after: { productId: input.product.id, orderId: input.orderId, enrollments: granted, source: input.source },
  });
  return granted;
}

/** Re-opens enrollments of an order that were locked for an overdue installment (RULE-007). */
export async function unlockOrderEnrollments(tx: Tx, orderId: string, actorId: string, reason: string) {
  const rows = await tx
    .update(enrollments)
    .set({ status: "active", lockReason: null })
    .where(and(eq(enrollments.orderId, orderId), eq(enrollments.status, "locked")))
    .returning({ id: enrollments.id });
  if (rows.length)
    await tx.insert(auditLog).values({
      actorId,
      action: "enrollment.unlock",
      entity: "orders",
      entityId: orderId,
      after: { enrollments: rows.map((r) => r.id), reason },
    });
  if (rows.length) await onEnrollmentUnlocked(tx, orderId);
  return rows.length;
}

/**
 * Does the user already have access to everything this product would grant, for at least as long?
 * (A term enrollment doesn't cover a lifetime product; a lifetime one covers everything.)
 */
export async function alreadyOwns(db: DbOrTx, userId: string, product: ProductWithItems & {}, now = new Date()) {
  for (const item of product.items) {
    const wouldEnd = await endsAtFor(db, product, item.courseId);
    const rows = await db
      .select({ endsAt: enrollments.endsAt, lessonId: enrollments.lessonId })
      .from(enrollments)
      .where(
        and(eq(enrollments.userId, userId), eq(enrollments.courseId, item.courseId), eq(enrollments.status, "active")),
      );
    const covers = rows.some((r) => {
      const scopeOk = r.lessonId === null || r.lessonId === item.lessonId;
      const timeOk =
        r.endsAt === null || (wouldEnd !== null && r.endsAt.getTime() >= wouldEnd.getTime() && r.endsAt > now);
      return scopeOk && timeOk;
    });
    if (!covers) return false;
  }
  return true;
}
