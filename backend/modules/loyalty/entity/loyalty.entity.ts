import { bigserial, index, integer, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createdAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";

/* ───────────── Loyalty points (2026-11-15) ───────────── */
export const loyaltyReasons = [
  "lesson_completed",
  "quiz_passed",
  "purchase",
  "referral_signup",
  "profile_completed",
  "daily_streak",
  "redeemed",
  "admin_adjustment",
  "expired",
] as const;

/**
 * Append-only points ledger: balance = sum(points). Earning rows are idempotent per
 * (user, reason, ref) so retries and replays never double-award.
 */
export const loyaltyEvents = pgTable(
  "loyalty_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    points: integer("points").notNull(),
    reason: text("reason", { enum: loyaltyReasons }).notNull(),
    /** What earned it (lesson id, attempt id, payment id, date…); null for manual rows. */
    ref: text("ref"),
    note: text("note"),
    createdBy: text("created_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("loyalty_events_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("loyalty_events_once_idx")
      .on(t.userId, t.reason, t.ref)
      .where(sql`ref is not null`),
  ],
);
