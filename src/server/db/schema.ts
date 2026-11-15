import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ───────────── Settings & audit ───────────── */

/**
 * Central key/value settings (active theme, theme overrides, grace days, …).
 * Values are validated by the service that owns each key; never read raw JSON in a page.
 */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  // Actor id (a user id, or "system"); no FK so history survives user deletion.
  updatedBy: text("updated_by"),
});

/** Every sensitive change writes one row here, in the same transaction as the change. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("audit_log_entity_idx").on(t.entity, t.entityId)],
);

/* ───────────── Auth (Better Auth core tables, plural names) ───────────── */

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  locale: text("locale").notNull().default("ar"),
  status: text("status", { enum: ["active", "suspended"] })
    .notNull()
    .default("active"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: ts("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/* ───────────── Roles & profiles ───────────── */

export const roleValues = ["student", "teacher", "marketer", "assistant_admin", "super_admin"] as const;

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: roleValues }).notNull(),
    grantedBy: text("granted_by"),
    grantedAt: ts("granted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const universities = pgTable("universities", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const branches = pgTable(
  "branches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    universityId: uuid("university_id")
      .notNull()
      .references(() => universities.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    nameAr: text("name_ar").notNull(),
    nameEn: text("name_en").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("branches_university_slug_idx").on(t.universityId, t.slug)],
);

/** High-school tracks (Qudurat, Tahsili, …). */
export const tracks = pgTable("tracks", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  active: boolean("active").notNull().default(true),
});

export const studentProfiles = pgTable(
  "student_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    stage: text("stage", { enum: ["university", "high_school"] }).notNull(),
    universityId: uuid("university_id").references(() => universities.id, { onDelete: "set null" }),
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
    major: text("major"),
    level: integer("level"),
    trackId: uuid("track_id").references(() => tracks.id, { onDelete: "set null" }),
    grade: integer("grade"),
    updatedAt: updatedAt(),
  },
  (t) => [index("student_profiles_university_idx").on(t.universityId, t.branchId)],
);

/* ───────────── Email ───────────── */

/**
 * Every email the platform sends is recorded here first, then delivered by the provider
 * (Resend) when configured. In development (no provider) this table is the mailbox.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    to: text("to").notNull(),
    kind: text("kind").notNull(),
    subject: text("subject").notNull(),
    text: text("text").notNull(),
    html: text("html").notNull(),
    provider: text("provider"),
    sentAt: ts("sent_at"),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("email_outbox_to_idx").on(t.to, t.createdAt)],
);

/* ───────────── Catalog (S3) ───────────── */

export const courseKinds = ["university_subject", "track_course", "general"] as const;
export const courseStatuses = ["draft", "in_review", "published", "archived"] as const;

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    kind: text("kind", { enum: courseKinds }).notNull(),
    universityId: uuid("university_id").references(() => universities.id, { onDelete: "restrict" }),
    trackId: uuid("track_id").references(() => tracks.id, { onDelete: "restrict" }),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    summaryAr: text("summary_ar").notNull().default(""),
    summaryEn: text("summary_en").notNull().default(""),
    /** Course code as the university writes it, e.g. "CS 214". */
    code: text("code"),
    color: text("color").notNull().default("#4338CA"),
    termLabel: text("term_label"),
    termEndsAt: ts("term_ends_at"),
    groupLink: text("group_link"),
    status: text("status", { enum: courseStatuses }).notNull().default("draft"),
    createdBy: text("created_by").notNull(),
    publishedAt: ts("published_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("courses_status_idx").on(t.status),
    index("courses_university_idx").on(t.universityId),
    index("courses_track_idx").on(t.trackId),
  ],
);

/** A university subject can be offered at some branches only; no rows = all branches. */
export const courseBranches = pgTable(
  "course_branches",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.branchId] })],
);

export const courseStaff = pgTable(
  "course_staff",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["teacher", "assistant"] }).notNull(),
    /** Revenue share in basis points (4000 = 40%). Only teachers earn. */
    revenueShareBps: integer("revenue_share_bps").notNull().default(0),
    addedAt: ts("added_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.userId] }), index("course_staff_user_idx").on(t.userId)],
);

export const units = pgTable(
  "units",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
  },
  (t) => [index("units_course_idx").on(t.courseId, t.position)],
);

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    unitId: uuid("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    slug: text("slug").notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    isFreePreview: boolean("is_free_preview").notNull().default(false),
    estimatedMinutes: integer("estimated_minutes").notNull().default(10),
    /** Video source and body arrive in S4 (lesson experience). */
    video: jsonb("video"),
    body: jsonb("body"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("lessons_unit_idx").on(t.unitId, t.position)],
);

export const reviewRequests = pgTable(
  "review_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    submittedBy: text("submitted_by").notNull(),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    note: text("note"),
    decidedBy: text("decided_by"),
    decidedAt: ts("decided_at"),
    decision: text("decision", { enum: ["approved", "changes_requested"] }),
    decisionNote: text("decision_note"),
  },
  (t) => [index("review_requests_course_idx").on(t.courseId, t.submittedAt)],
);

/* ───────────── Access (S4 minimal, extended by commerce in S5) ───────────── */

export const enrollmentStatuses = ["active", "locked", "expired", "refunded", "revoked"] as const;

/**
 * The single source of truth for "may this student open this course's paid lessons".
 * Orders, codes, manual activation and bundles (S5) all end in a row here.
 */
export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    source: text("source", { enum: ["order", "code", "manual", "bundle"] }).notNull(),
    /** The order that granted it (no FK: orders is declared later in this file; checked in services). */
    orderId: uuid("order_id"),
    /** For single-lesson products: the only lesson this enrollment opens. Null = the whole course. */
    lessonId: uuid("lesson_id"),
    status: text("status", { enum: enrollmentStatuses }).notNull().default("active"),
    lockReason: text("lock_reason"),
    startsAt: ts("starts_at").notNull().defaultNow(),
    endsAt: ts("ends_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("enrollments_user_idx").on(t.userId),
    index("enrollments_course_idx").on(t.courseId),
    // INV-7: one active enrollment per (user, course, lesson scope); null lesson = whole course.
    uniqueIndex("enrollments_one_active_idx")
      .on(t.userId, t.courseId, sql`coalesce(${t.lessonId}, '00000000-0000-0000-0000-000000000000'::uuid)`)
      .where(sql`status = 'active'`),
  ],
);

/* ───────────── Content files (S4) ───────────── */

export const filePurposes = ["attachment", "image", "receipt", "submission"] as const;

/** Private objects in the bucket. Never served directly: a service checks access and signs a short URL. */
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bucketKey: text("bucket_key").notNull().unique(),
    originalName: text("original_name").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    purpose: text("purpose", { enum: filePurposes }).notNull(),
    ownerId: text("owner_id").notNull(),
    /** False until the upload is confirmed present in the bucket. */
    uploaded: boolean("uploaded").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId)],
);

export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "restrict" }),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    downloadable: boolean("downloadable").notNull().default(false),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("attachments_lesson_idx").on(t.lessonId, t.position)],
);

/** Proposed edits to a published lesson (FR-045). Approval copies body/video into the lesson. */
export const lessonRevisions = pgTable(
  "lesson_revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    authorId: text("author_id").notNull(),
    body: jsonb("body"),
    video: jsonb("video"),
    status: text("status", { enum: ["in_review", "approved", "rejected"] })
      .notNull()
      .default("in_review"),
    note: text("note"),
    decidedBy: text("decided_by"),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
    decidedAt: ts("decided_at"),
  },
  (t) => [index("lesson_revisions_lesson_idx").on(t.lessonId, t.status)],
);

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

export const paymentProviders = ["bank_transfer", "activation_code", "manual", "moyasar"] as const;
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
    expiresAt: ts("expires_at"),
    redeemedBy: text("redeemed_by"),
    redeemedAt: ts("redeemed_at"),
  },
  (t) => [index("activation_codes_batch_idx").on(t.batchId)],
);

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

/** Lesson progress (S9 owns the UI; refunds need consumption now, RULE-011). */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    videoSeconds: integer("video_seconds").notNull().default(0),
    videoBps: integer("video_bps").notNull().default(0),
    readBps: integer("read_bps").notNull().default(0),
    checkPassed: boolean("check_passed").notNull().default(false),
    /** Last video position, for "continue where you left off" and drop-off reports (FR-090, FR-103). */
    positionSec: integer("position_sec").notNull().default(0),
    lastViewedAt: ts("last_viewed_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.lessonId] }),
    index("lesson_progress_history_idx").on(t.userId, t.lastViewedAt),
  ],
);

/* ───────────── Assessment (S7–S8) ───────────── */

export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    kind: text("kind", { enum: ["quiz", "exam", "assignment"] }).notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    instructionsAr: text("instructions_ar").notNull().default(""),
    timeLimitSec: integer("time_limit_sec"),
    maxAttempts: integer("max_attempts"),
    opensAt: ts("opens_at"),
    closesAt: ts("closes_at"),
    passBps: integer("pass_bps").notNull().default(5000),
    showAnswers: text("show_answers", { enum: ["never", "after_submit", "after_close"] })
      .notNull()
      .default("after_submit"),
    maxScore: integer("max_score"),
    published: boolean("published").notNull().default(false),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("assessments_course_idx").on(t.courseId)],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    type: text("type", { enum: ["single", "multiple", "truefalse", "order", "match", "fill"] }).notNull(),
    promptEn: text("prompt_en").notNull(),
    promptAr: text("prompt_ar").notNull(),
    data: jsonb("data").notNull(),
    /** Server-only (INV-9): never selected for student payloads before results are allowed. */
    answer: jsonb("answer").notNull(),
    explanationAr: text("explanation_ar").notNull(),
    points: integer("points").notNull().default(1),
  },
  (t) => [index("questions_assessment_idx").on(t.assessmentId, t.position)],
);

export const attempts = pgTable(
  "attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: ts("started_at").notNull().defaultNow(),
    deadlineAt: ts("deadline_at"),
    submittedAt: ts("submitted_at"),
    autoSubmitted: boolean("auto_submitted").notNull().default(false),
    questionOrder: jsonb("question_order").$type<string[]>().notNull(),
    responses: jsonb("responses").$type<Record<string, unknown>>().notNull().default({}),
    score: integer("score"),
    maxScore: integer("max_score"),
  },
  (t) => [
    index("attempts_user_idx").on(t.assessmentId, t.userId),
    index("attempts_open_idx").on(t.submittedAt, t.deadlineAt),
  ],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "restrict" }),
    text: text("text"),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    score: integer("score"),
    feedback: text("feedback"),
    gradedBy: text("graded_by"),
    gradedAt: ts("graded_at"),
  },
  (t) => [
    index("submissions_assessment_idx").on(t.assessmentId, t.gradedAt),
    index("submissions_user_idx").on(t.userId),
  ],
);

/* ───────────── Engagement (S9) ───────────── */

/** Favorite lessons (FR-091). */
export const favorites = pgTable(
  "favorites",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("favorites_user_idx").on(t.userId, t.createdAt)],
);

/** Lesson Q&A (FR-092, RULE-013). Visible to the course's enrolled students and staff. */
export const lessonQuestions = pgTable(
  "lesson_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    hiddenAt: ts("hidden_at"),
    hiddenBy: text("hidden_by"),
    /** First answer by course staff or an admin; null = in the staff inbox. */
    answeredAt: ts("answered_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("lesson_questions_lesson_idx").on(t.lessonId, t.createdAt),
    index("lesson_questions_inbox_idx").on(t.courseId, t.answeredAt),
  ],
);

export const lessonAnswers = pgTable(
  "lesson_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => lessonQuestions.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    byStaff: boolean("by_staff").notNull().default(false),
    hiddenAt: ts("hidden_at"),
    createdAt: createdAt(),
  },
  (t) => [index("lesson_answers_question_idx").on(t.questionId, t.createdAt)],
);

export const notificationKinds = [
  "new_lesson",
  "installment_due",
  "installment_overdue",
  "enrollment_locked",
  "enrollment_unlocked",
  "payment_approved",
  "payment_rejected",
  "refund_decided",
  "assignment_graded",
  "question_answered",
  "new_question",
  "exam_published",
  "broadcast",
] as const;
export const deliveryStates = ["pending", "sent", "skipped", "failed"] as const;

/**
 * In-app notifications (FR-093). Every notification is a row here; email and push are delivered
 * from it by the worker (`notifications.deliver`), so actions never wait on a provider.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: notificationKinds }).notNull(),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull(),
    bodyAr: text("body_ar").notNull().default(""),
    bodyEn: text("body_en").notNull().default(""),
    /** Path inside the site without the locale, e.g. `/app/orders`. */
    link: text("link"),
    readAt: ts("read_at"),
    emailState: text("email_state", { enum: deliveryStates }).notNull().default("pending"),
    pushState: text("push_state", { enum: deliveryStates }).notNull().default("pending"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.createdAt),
    index("notifications_unread_idx")
      .on(t.userId)
      .where(sql`read_at is null`),
    index("notifications_delivery_idx")
      .on(t.createdAt)
      .where(sql`email_state = 'pending' or push_state = 'pending'`),
  ],
);

/** Per-kind opt-outs; a missing row means email and push are on. In-app is always on. */
export const notificationPrefs = pgTable(
  "notification_prefs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: notificationKinds }).notNull(),
    email: boolean("email").notNull().default(true),
    push: boolean("push").notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind] })],
);

/** Web Push subscriptions (one per browser). Removed when the push service answers 404/410. */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);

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
