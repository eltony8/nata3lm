import type { Db } from "@/server/db/client";
import type { ProductWithItemsDto } from "@/server/modules/commerce/dto/products.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { enrollmentsRepository as repo } from "@/server/modules/commerce/repository/enrollments.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { onEnrollmentUnlocked } from "@/server/modules/notifications/service/notify-events.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";

type DbOrTx = Executor;
type ProductWithItems = ProductWithItemsDto;

/** When access from this product ends (RULE-004): term → course term end + grace; others → never. */
export async function endsAtFor(db: DbOrTx, product: ProductWithItems & {}, courseId: string): Promise<Date | null> {
  if (product.type !== "term") return null;
  const termEndsAt = await repo.courseTermEnd(db, courseId);
  if (!termEndsAt) return null;
  const grace = await getSetting(db as Db, "term_grace_days");
  return new Date(termEndsAt.getTime() + grace * 24 * 60 * 60 * 1000);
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
    const existing = await repo.findForScope(tx, input.userId, item.courseId, item.lessonId);
    if (existing && (existing.status === "active" || existing.status === "locked" || existing.status === "expired")) {
      const later =
        existing.endsAt === null || endsAt === null
          ? null
          : new Date(Math.max(existing.endsAt.getTime(), endsAt.getTime()));
      await repo.update(tx, existing.id, {
        status: "active",
        lockReason: null,
        endsAt: later,
        orderId: input.orderId ?? existing.orderId,
      });
      granted.push(existing.id);
    } else {
      granted.push(
        await repo.insert(tx, {
          userId: input.userId,
          courseId: item.courseId,
          lessonId: item.lessonId,
          source: input.product.type === "bundle" ? "bundle" : input.source,
          orderId: input.orderId,
          endsAt,
        }),
      );
    }
  }
  await auditRepository.insert(tx, {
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
  const ids = await repo.unlockOrder(tx, orderId);
  if (ids.length) {
    await auditRepository.insert(tx, {
      actorId,
      action: "enrollment.unlock",
      entity: "orders",
      entityId: orderId,
      after: { enrollments: ids, reason },
    });
    await onEnrollmentUnlocked(tx, orderId);
  }
  return ids.length;
}

/**
 * Does the user already have access to everything this product would grant, for at least as long?
 * (A term enrollment doesn't cover a lifetime product; a lifetime one covers everything.)
 */
export async function alreadyOwns(db: DbOrTx, userId: string, product: ProductWithItems & {}, now = new Date()) {
  for (const item of product.items) {
    const wouldEnd = await endsAtFor(db, product, item.courseId);
    const rows = await repo.activeInCourse(db, userId, item.courseId);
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
