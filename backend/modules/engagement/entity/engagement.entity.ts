import { bigserial, boolean, index, integer, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { ts, createdAt, updatedAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { courses, lessons } from "../../catalog/entity/catalog.entity.ts";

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
