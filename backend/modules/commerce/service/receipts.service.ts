import type { Db } from "@/server/db/client";
import { can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { signDownload } from "@/server/integrations/storage";
import { auditRepository } from "@/server/common/audit.repository";
import { paymentsRepository } from "@/server/modules/commerce/repository/payments.repository";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";

/** Signed (10 min) URL of a payment's receipt: for commerce admins and the payment's owner. Audited. */
export async function getSignedReceiptUrl(db: Db, actor: Actor | null, paymentId: string) {
  if (!actor) throw new ForbiddenError("self");
  const row = await paymentsRepository.findWithReceipt(db, paymentId);
  if (!row) throw new CommerceError("not_found");
  if (row.order.userId !== actor.id && !can(actor, "commerce.manage")) throw new ForbiddenError("commerce.manage");
  await auditRepository.insert(db, {
    actorId: actor.id,
    action: "payment.receipt_view",
    entity: "payments",
    entityId: paymentId,
  });
  return signDownload(row.file.bucketKey, { filename: row.file.originalName, inline: true });
}
