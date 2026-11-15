import { index, pgTable, primaryKey, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { ts, createdAt, updatedAt } from "./columns.ts";
import { users } from "./auth.entity.ts";
import { courses, lessons } from "./catalog.entity.ts";
import { orders, products } from "./commerce.entity.ts";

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
