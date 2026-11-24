import { boolean, index, integer, pgTable, primaryKey, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt, updatedAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { courses, lessons } from "../../catalog/entity/catalog.entity.ts";
import { files } from "../../lessons/entity/file.entity.ts";

/* ───────────── Commerce (S5–S6) ───────────── */
export const productTypes = ["term", "lifetime", "lesson", "bundle"] as const;

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type", { enum: productTypes }).notNull(),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  priceHalalas: integer("price_halalas").notNull(),
  oldPriceHalalas: integer("old_price_halalas"),
  installmentsAllowed: boolean("installments_allowed").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** What a product unlocks: whole courses, or one lesson for `lesson` products. */
export const productItems = pgTable(
  "product_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "restrict" }),
  },
  (t) => [index("product_items_product_idx").on(t.productId), index("product_items_course_idx").on(t.courseId)],
);

/** Fixed installment dates per product (RULE-005). */
export const installmentDates = pgTable(
  "installment_dates",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    dueDate: ts("due_date").notNull(),
  },
  (t) => [primaryKey({ columns: [t.productId, t.seq] })],
);

export const orderStatuses = ["pending_payment", "partially_paid", "paid", "cancelled", "refunded"] as const;

/** Amounts are a snapshot taken at checkout; product price changes never alter an order. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    plan: text("plan", { enum: ["full", "installments"] }).notNull(),
    subtotal: integer("subtotal").notNull(),
    couponDiscount: integer("coupon_discount").notNull().default(0),
    referralDiscount: integer("referral_discount").notNull().default(0),
    creditUsed: integer("credit_used").notNull().default(0),
    total: integer("total").notNull(),
    couponId: uuid("coupon_id"),
    referralCodeUserId: text("referral_code_user_id"),
    marketerCodeId: uuid("marketer_code_id"),
    status: text("status", { enum: orderStatuses }).notNull().default("pending_payment"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_status_idx").on(t.status)],
);

export const dueStatuses = ["upcoming", "due", "overdue", "paid", "waived"] as const;

export const installmentDues = pgTable(
  "installment_dues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    amount: integer("amount").notNull(),
    dueAt: ts("due_at").notNull(),
    status: text("status", { enum: dueStatuses }).notNull().default("upcoming"),
    paidAt: ts("paid_at"),
    reminded3dAt: ts("reminded_3d_at"),
    reminded1dAt: ts("reminded_1d_at"),
  },
  (t) => [
    uniqueIndex("installment_dues_order_seq_idx").on(t.orderId, t.seq),
    index("installment_dues_due_idx").on(t.status, t.dueAt),
  ],
);

export const paymentProviders = ["bank_transfer", "activation_code", "manual", "moyasar", "paymob"] as const;
export const paymentStatuses = ["pending_review", "approved", "rejected", "refunded"] as const;

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    installmentDueId: uuid("installment_due_id").references(() => installmentDues.id, { onDelete: "restrict" }),
    provider: text("provider", { enum: paymentProviders }).notNull(),
    amount: integer("amount").notNull(),
    feeHalalas: integer("fee_halalas").notNull().default(0),
    status: text("status", { enum: paymentStatuses }).notNull(),
    receiptFileId: uuid("receipt_file_id").references(() => files.id, { onDelete: "restrict" }),
    providerRef: text("provider_ref").unique(),
    reviewedBy: text("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    rejectReason: text("reject_reason"),
    createdAt: createdAt(),
  },
  (t) => [index("payments_order_idx").on(t.orderId), index("payments_status_idx").on(t.status, t.createdAt)],
);

export const activationCodeBatches = pgTable("activation_code_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  count: integer("count").notNull(),
  note: text("note"),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
});

/** RULE-022: hashed, single-use, race-safe redemption. */
export const activationCodes = pgTable(
  "activation_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => activationCodeBatches.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    codeHash: text("code_hash").notNull().unique(),
    codePlain: text("code_plain"),
    expiresAt: ts("expires_at"),
    redeemedBy: text("redeemed_by"),
    redeemedAt: ts("redeemed_at"),
  },
  (t) => [index("activation_codes_batch_idx").on(t.batchId)],
);
