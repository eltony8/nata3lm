import { index, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, ts } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { files } from "../../lessons/entity/file.entity.ts";

export const walletTopupStatuses = ["pending_review", "approved", "rejected"] as const;
export const walletTopupMethods = ["bank_transfer", "paymob", "manual"] as const;

/**
 * A request to add money to a student's wallet. Approving it adds one `wallet_topup` ledger entry
 * (the wallet balance is the student's credit balance, see ledger.service creditBalance).
 */
export const walletTopups = pgTable(
  "wallet_topups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    /** Halalas. */
    amount: integer("amount").notNull(),
    method: text("method", { enum: walletTopupMethods }).notNull(),
    status: text("status", { enum: walletTopupStatuses }).notNull().default("pending_review"),
    receiptFileId: uuid("receipt_file_id").references(() => files.id, { onDelete: "set null" }),
    /** "paymob:<transaction id>" once the gateway confirmed it (idempotency key). */
    providerRef: text("provider_ref"),
    note: text("note"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    rejectReason: text("reject_reason"),
    createdAt: createdAt(),
  },
  (t) => [
    index("wallet_topups_status_idx").on(t.status, t.createdAt),
    index("wallet_topups_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("wallet_topups_provider_ref_idx").on(t.providerRef),
  ],
);
