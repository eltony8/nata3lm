import { desc, eq } from "drizzle-orm";
import { files, users, walletTopups } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type WalletTopupRow = typeof walletTopups.$inferSelect;
export type NewWalletTopup = typeof walletTopups.$inferInsert;

/** Wallet top-up requests (the money itself is a `wallet_topup` ledger entry added on approval). */
export const walletRepository = {
  async insertTopup(db: Executor, data: NewWalletTopup) {
    const [row] = await db.insert(walletTopups).values(data).returning();
    return row;
  },

  async findTopup(db: Executor, id: string) {
    const [row] = await db.select().from(walletTopups).where(eq(walletTopups.id, id));
    return row ?? null;
  },

  /** Locks the row until the transaction ends (two approvals can't both credit). */
  async findTopupForUpdate(tx: Executor, id: string) {
    const [row] = await tx.select().from(walletTopups).where(eq(walletTopups.id, id)).for("update");
    return row ?? null;
  },

  async findByProviderRef(db: Executor, providerRef: string) {
    const [row] = await db.select().from(walletTopups).where(eq(walletTopups.providerRef, providerRef));
    return row ?? null;
  },

  async updateTopup(db: Executor, id: string, data: Partial<NewWalletTopup>) {
    await db.update(walletTopups).set(data).where(eq(walletTopups.id, id));
  },

  topupsOf(db: Executor, userId: string, limit: number) {
    return db
      .select()
      .from(walletTopups)
      .where(eq(walletTopups.userId, userId))
      .orderBy(desc(walletTopups.createdAt))
      .limit(limit);
  },

  /** Admin list: every top-up in a status with the student. */
  forAdmin(db: Executor, status: WalletTopupRow["status"]) {
    return db
      .select({ topup: walletTopups, userName: users.name, userEmail: users.email })
      .from(walletTopups)
      .innerJoin(users, eq(users.id, walletTopups.userId))
      .where(eq(walletTopups.status, status))
      .orderBy(desc(walletTopups.createdAt))
      .limit(200);
  },

  async findFile(db: Executor, id: string) {
    const [row] = await db.select().from(files).where(eq(files.id, id));
    return row ?? null;
  },
};
