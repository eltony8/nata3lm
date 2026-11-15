import { and, asc, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import {
  attachments,
  courseStaff,
  courses,
  enrollments,
  files,
  lessonRevisions,
  lessons,
  units,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type LessonRow = typeof lessons.$inferSelect;
export type CourseRow = typeof courses.$inferSelect;
export type FileRow = typeof files.$inferSelect;
export type AttachmentRow = typeof attachments.$inferSelect;
export type RevisionRow = typeof lessonRevisions.$inferSelect;

const activeNow = (now: Date) => or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now));

/** Lessons, their attachments and revisions, plus the access lookups the player needs. */
export const lessonsRepository = {
  async findWithCourse(db: Executor, lessonId: string) {
    const [row] = await db
      .select({ lesson: lessons, course: courses })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .innerJoin(courses, eq(courses.id, units.courseId))
      .where(eq(lessons.id, lessonId));
    return row ?? null;
  },

  async findBySlugs(db: Executor, courseSlug: string, lessonSlug: string) {
    const [row] = await db
      .select({ lesson: lessons, course: courses })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .innerJoin(courses, eq(courses.id, units.courseId))
      .where(and(eq(courses.slug, courseSlug), eq(lessons.slug, lessonSlug)));
    return row ?? null;
  },

  async staffRole(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .select({ role: courseStaff.role })
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
    return row?.role ?? null;
  },

  filesByIds(db: Executor, ids: string[]) {
    if (!ids.length) return Promise.resolve([] as FileRow[]);
    return db.select().from(files).where(inArray(files.id, ids));
  },

  async findFile(db: Executor, id: string) {
    const [row] = await db.select().from(files).where(eq(files.id, id));
    return row ?? null;
  },

  async updateContent(db: Executor, lessonId: string, content: { body: unknown; video: unknown }) {
    await db
      .update(lessons)
      .set({ body: content.body as LessonRow["body"], video: content.video as LessonRow["video"] })
      .where(eq(lessons.id, lessonId));
  },

  /* ───── Revisions ───── */

  async insertRevision(db: Executor, data: typeof lessonRevisions.$inferInsert) {
    const [row] = await db.insert(lessonRevisions).values(data).returning({ id: lessonRevisions.id });
    return row.id;
  },

  async findRevision(db: Executor, id: string) {
    const [row] = await db.select().from(lessonRevisions).where(eq(lessonRevisions.id, id));
    return row ?? null;
  },

  async updateRevision(db: Executor, id: string, data: Partial<typeof lessonRevisions.$inferInsert>) {
    await db.update(lessonRevisions).set(data).where(eq(lessonRevisions.id, id));
  },

  pendingRevisions(db: Executor) {
    return db
      .select({
        id: lessonRevisions.id,
        lessonId: lessonRevisions.lessonId,
        lessonTitleAr: lessons.titleAr,
        lessonTitleEn: lessons.titleEn,
        courseId: courses.id,
        courseTitleAr: courses.titleAr,
        authorId: lessonRevisions.authorId,
        note: lessonRevisions.note,
        createdAt: lessonRevisions.createdAt,
      })
      .from(lessonRevisions)
      .innerJoin(lessons, eq(lessons.id, lessonRevisions.lessonId))
      .innerJoin(units, eq(units.id, lessons.unitId))
      .innerJoin(courses, eq(courses.id, units.courseId))
      .where(eq(lessonRevisions.status, "in_review"))
      .orderBy(asc(lessonRevisions.createdAt));
  },

  revisionsOf(db: Executor, lessonId: string) {
    return db
      .select()
      .from(lessonRevisions)
      .where(eq(lessonRevisions.lessonId, lessonId))
      .orderBy(desc(lessonRevisions.createdAt));
  },

  /* ───── Attachments ───── */

  async countAttachments(db: Executor, lessonId: string) {
    const rows = await db.select({ id: attachments.id }).from(attachments).where(eq(attachments.lessonId, lessonId));
    return rows.length;
  },

  async insertAttachment(db: Executor, data: typeof attachments.$inferInsert) {
    const [row] = await db.insert(attachments).values(data).returning();
    return row;
  },

  async findAttachment(db: Executor, id: string) {
    const [row] = await db.select().from(attachments).where(eq(attachments.id, id));
    return row ?? null;
  },

  async findAttachmentWithFile(db: Executor, id: string) {
    const [row] = await db
      .select({ att: attachments, file: files })
      .from(attachments)
      .innerJoin(files, eq(files.id, attachments.fileId))
      .where(eq(attachments.id, id));
    return row ?? null;
  },

  async deleteAttachment(db: Executor, id: string) {
    await db.delete(attachments).where(eq(attachments.id, id));
  },

  attachmentsWithFiles(db: Executor, lessonId: string) {
    return db
      .select({ att: attachments, file: files })
      .from(attachments)
      .innerJoin(files, eq(files.id, attachments.fileId))
      .where(eq(attachments.lessonId, lessonId))
      .orderBy(asc(attachments.position));
  },

  /* ───── Access ───── */

  /**
   * An active, unexpired enrollment. With `lessonId`, a single-lesson enrollment for that lesson
   * also counts; without it, only whole-course enrollments count.
   */
  async hasActiveEnrollment(db: Executor, userId: string, courseId: string, lessonId: string | undefined, now: Date) {
    const [row] = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, userId),
          eq(enrollments.courseId, courseId),
          eq(enrollments.status, "active"),
          activeNow(now),
          lessonId
            ? or(isNull(enrollments.lessonId), eq(enrollments.lessonId, lessonId))
            : isNull(enrollments.lessonId),
        ),
      )
      .limit(1);
    return Boolean(row);
  },

  /** Lessons the user bought one by one in this course (active, unexpired). */
  async ownedLessonIds(db: Executor, userId: string, courseId: string, now: Date) {
    const rows = await db
      .select({ lessonId: enrollments.lessonId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, userId),
          eq(enrollments.courseId, courseId),
          eq(enrollments.status, "active"),
          activeNow(now),
        ),
      );
    return rows.map((r) => r.lessonId).filter((id): id is string => !!id);
  },

  /* ───── Outline ───── */

  unitsOf(db: Executor, courseId: string) {
    return db.select().from(units).where(eq(units.courseId, courseId)).orderBy(asc(units.position));
  },

  outline(db: Executor, unitIds: string[]) {
    if (!unitIds.length) return Promise.resolve([]);
    return db
      .select({
        id: lessons.id,
        unitId: lessons.unitId,
        slug: lessons.slug,
        titleAr: lessons.titleAr,
        titleEn: lessons.titleEn,
        isFreePreview: lessons.isFreePreview,
        estimatedMinutes: lessons.estimatedMinutes,
        position: lessons.position,
      })
      .from(lessons)
      .where(inArray(lessons.unitId, unitIds))
      .orderBy(asc(lessons.position));
  },
};
