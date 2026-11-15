import { boolean, index, integer, jsonb, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt, updatedAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { branches, tracks, universities } from "../../users/entity/profile.entity.ts";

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
