import { boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt, updatedAt } from "../../../common/columns.ts";
import { users } from "../../users/entity/auth.entity.ts";
import { courses, lessons } from "../../catalog/entity/catalog.entity.ts";
import { files } from "../../lessons/entity/file.entity.ts";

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
    type: text("type", { enum: ["single", "multiple", "truefalse", "order", "match", "fill", "essay"] }).notNull(),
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
    manualGrades: jsonb("manual_grades")
      .$type<Record<string, { score: number; feedback?: string }>>()
      .notNull()
      .default({}),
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

/* ───────────── Question Banks ───────────── */

export const questionBanks = pgTable(
  "question_banks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    titleAr: text("title_ar").notNull(),
    titleEn: text("title_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("question_banks_owner_idx").on(t.ownerId)],
);

/** Links a question bank to one or multiple courses across any university. */
export const questionBankCourses = pgTable(
  "question_bank_courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bankId: uuid("bank_id")
      .notNull()
      .references(() => questionBanks.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("question_bank_courses_unique").on(t.bankId, t.courseId),
    index("question_bank_courses_course_idx").on(t.courseId),
  ],
);

export const questionBankItems = pgTable(
  "question_bank_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bankId: uuid("bank_id")
      .notNull()
      .references(() => questionBanks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    type: text("type", { enum: ["single", "multiple", "truefalse", "order", "match", "fill", "essay"] }).notNull(),
    promptEn: text("prompt_en").notNull(),
    promptAr: text("prompt_ar").notNull(),
    data: jsonb("data").notNull(),
    answer: jsonb("answer").notNull(),
    explanationAr: text("explanation_ar").notNull(),
    points: integer("points").notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index("question_bank_items_bank_idx").on(t.bankId, t.position)],
);
