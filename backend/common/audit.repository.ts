import { auditLog } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type AuditRecord = typeof auditLog.$inferInsert;

/** Audit log writes (AGENTS rule 4: same transaction as the change they describe). */
export const auditRepository = {
  async insert(db: Executor, record: AuditRecord) {
    await db.insert(auditLog).values(record);
  },
};
