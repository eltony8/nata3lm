import { eq } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { auditLog, files, orders, payments } from "@/server/db/schema";
import { can, ForbiddenError, type Actor } from "@/server/permissions";
import { signDownload } from "@/server/integrations/storage";
import { CommerceError } from "./commerce-errors.service";

/** Signed (10 min) URL of a payment's receipt: for commerce admins and the payment's owner. Audited. */
export async function getSignedReceiptUrl(db: Db, actor: Actor | null, paymentId: string) {
  if (!actor) throw new ForbiddenError("self");
  const [row] = await db
    .select({ payment: payments, order: orders, file: files })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(files, eq(files.id, payments.receiptFileId))
    .where(eq(payments.id, paymentId));
  if (!row) throw new CommerceError("not_found");
  if (row.order.userId !== actor.id && !can(actor, "commerce.manage")) throw new ForbiddenError("commerce.manage");
  await db
    .insert(auditLog)
    .values({ actorId: actor.id, action: "payment.receipt_view", entity: "payments", entityId: paymentId });
  return signDownload(row.file.bucketKey, { filename: row.file.originalName, inline: true });
}
