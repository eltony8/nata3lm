import { and, count, desc, eq, gt, gte, isNull, or } from "drizzle-orm";
import { activationCodeBatches, activationCodes, auditLog } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type ActivationCodeRow = typeof activationCodes.$inferSelect;

/** Activation code batches and codes (only hashes are stored). */
export const activationCodesRepository = {
  async insertBatch(db: Executor, data: typeof activationCodeBatches.$inferInsert) {
    const [row] = await db.insert(activationCodeBatches).values(data).returning({ id: activationCodeBatches.id });
    return row.id;
  },

  async insertCodes(db: Executor, rows: (typeof activationCodes.$inferInsert)[]) {
    if (rows.length) await db.insert(activationCodes).values(rows);
  },

  /** Failed redemptions by the user since `since` (from the audit log; rate limit). */
  async countFailedRedeems(db: Executor, userId: string, since: Date) {
    const [row] = await db
      .select({ n: count() })
      .from(auditLog)
      .where(and(eq(auditLog.actorId, userId), eq(auditLog.action, "codes.redeem_failed"), gte(auditLog.at, since)));
    return row?.n ?? 0;
  },

  /**
   * Claims an unredeemed, unexpired code for the user. Race-safe: the UPDATE only matches while
   * `redeemed_by` is null, so two parallel claims can't both win. Null when nothing matched.
   */
  async claim(tx: Executor, hash: string, userId: string, now: Date) {
    const [row] = await tx
      .update(activationCodes)
      .set({ redeemedBy: userId, redeemedAt: now })
      .where(
        and(
          eq(activationCodes.codeHash, hash),
          isNull(activationCodes.redeemedBy),
          or(isNull(activationCodes.expiresAt), gt(activationCodes.expiresAt, now)),
        ),
      )
      .returning();
    return row ?? null;
  },

  async findByHash(db: Executor, hash: string) {
    const [row] = await db.select().from(activationCodes).where(eq(activationCodes.codeHash, hash));
    return row ?? null;
  },

  listBatches(db: Executor) {
    return db.select().from(activationCodeBatches).orderBy(desc(activationCodeBatches.createdAt));
  },

  async countRedeemed(db: Executor, batchId: string) {
    const [row] = await db
      .select({ used: count() })
      .from(activationCodes)
      .where(and(eq(activationCodes.batchId, batchId), gt(activationCodes.redeemedAt, new Date(0))));
    return row?.used ?? 0;
  },

  listCodesByBatch(db: Executor, batchId: string) {
    return db
      .select({
        id: activationCodes.id,
        codePlain: activationCodes.codePlain,
        expiresAt: activationCodes.expiresAt,
        redeemedBy: activationCodes.redeemedBy,
        redeemedAt: activationCodes.redeemedAt,
      })
      .from(activationCodes)
      .where(eq(activationCodes.batchId, batchId));
  },
};
