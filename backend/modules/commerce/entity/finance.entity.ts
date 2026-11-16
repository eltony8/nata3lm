import { boolean, index, integer, jsonb, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { orders } from "./commerce.entity.ts";

/* ───────────── Commerce II (S6): discounts, attribution, money owed, refunds ───────────── */
export const coupons = pgTable("coupons", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Stored uppercase. */
  code: text("code").notNull().unique(),
  kind: text("kind", { enum: ["percent", "fixed"] }).notNull(),
  /** Basis points for percent, halalas for fixed. */
  value: integer("value").notNull(),
  startsAt: ts("starts_at"),
  endsAt: ts("ends_at"),
  maxUses: integer("max_uses"),
  perUserLimit: integer("per_user_limit").notNull().default(1),
  /** Empty = every product. */
  productIds: jsonb("product_ids").$type<string[]>().notNull().default([]),
  uses: integer("uses").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "restrict" }),
    userId: text("user_id").notNull(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.couponId, t.orderId] }),
    index("coupon_redemptions_user_idx").on(t.couponId, t.userId),
  ],
);

/** One referral code per student (RULE-010). */
export const referralCodes = pgTable("referral_codes", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  createdAt: createdAt(),
});

export const marketerCodes = pgTable("marketer_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  code: text("code").notNull().unique(),
  commissionBps: integer("commission_bps").notNull(),
  studentDiscountBps: integer("student_discount_bps").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

/** Marketer attribution from /r/<code> visits (RULE-009), for a signed-in user. */
export const attributions = pgTable(
  "attributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    marketerCodeId: uuid("marketer_code_id")
      .notNull()
      .references(() => marketerCodes.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("attributions_user_idx").on(t.userId, t.expiresAt)],
);

export const ledgerKinds = [
  "teacher_share",
  "marketer_commission",
  "referral_credit",
  "credit_spent",
  "refund_reversal",
  "payout",
  "adjustment",
  /** Loyalty points converted to platform credit (counts in the student's credit balance). */
  "loyalty_credit",
  /** Money the student added to their wallet (bank transfer, card, or the admin). Counts in the credit balance. */
  "wallet_topup",
] as const;

/** Money owed to people. Append-only (INV-3): corrections are new rows, never updates. Balance = sum. */
export const ledgerEntries = pgTable(
  "ledger_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    beneficiaryId: text("beneficiary_id").notNull(),
    kind: text("kind", { enum: ledgerKinds }).notNull(),
    /** Signed halalas: positive = owed to the beneficiary. */
    amount: integer("amount").notNull(),
    orderId: uuid("order_id"),
    paymentId: uuid("payment_id"),
    payoutId: uuid("payout_id"),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("ledger_beneficiary_idx").on(t.beneficiaryId, t.createdAt),
    index("ledger_payment_idx").on(t.paymentId),
  ],
);

export const payouts = pgTable("payouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  beneficiaryId: text("beneficiary_id").notNull(),
  amount: integer("amount").notNull(),
  method: text("method").notNull(),
  reference: text("reference").notNull(),
  paidAt: ts("paid_at").notNull(),
  recordedBy: text("recorded_by").notNull(),
  createdAt: createdAt(),
});

export const refundRequests = pgTable(
  "refund_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    userId: text("user_id").notNull(),
    reason: text("reason").notNull(),
    consumptionBps: integer("consumption_bps").notNull(),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    decidedBy: text("decided_by"),
    decidedAt: ts("decided_at"),
    note: text("note"),
    payoutReference: text("payout_reference"),
    createdAt: createdAt(),
  },
  (t) => [index("refund_requests_status_idx").on(t.status, t.createdAt)],
);
