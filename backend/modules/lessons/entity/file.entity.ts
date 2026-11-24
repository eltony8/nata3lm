import { boolean, index, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { ts, createdAt } from "../../../common/columns.ts";
import { lessons } from "../../catalog/entity/catalog.entity.ts";

/* ───────────── Content files (S4) ───────────── */
export const filePurposes = ["attachment", "image", "receipt", "submission", "video"] as const;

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
