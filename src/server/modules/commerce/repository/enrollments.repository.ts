import { and, eq, gt, isNull, or } from "drizzle-orm";
import { courses, enrollments } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type EnrollmentRow = typeof enrollments.$inferSelect;
export type NewEnrollment = typeof enrollments.$inferInsert;

/** Enrollments: who can open which course (or lesson), and until when. */
export const enrollmentsRepository = {
  /** Students with an active, unexpired enrollment in the course (whole course or single lessons). */
  async activeUserIds(db: Executor, courseId: string, now: Date) {
    const rows = await db
      .selectDistinct({ id: enrollments.userId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.courseId, courseId),
          eq(enrollments.status, "active"),
          or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now)),
        ),
      );
    return rows.map((r) => r.id);
  },

  async courseTermEnd(db: Executor, courseId: string) {
    const [row] = await db.select({ termEndsAt: courses.termEndsAt }).from(courses).where(eq(courses.id, courseId));
    return row?.termEndsAt ?? null;
  },

  /** The oldest enrollment of the user in a course, for one lesson (lessonId) or the whole course (null). */
  async findForScope(db: Executor, userId: string, courseId: string, lessonId: string | null) {
    const scope = lessonId ? eq(enrollments.lessonId, lessonId) : isNull(enrollments.lessonId);
    const [row] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId), scope))
      .orderBy(enrollments.createdAt)
      .limit(1);
    return row ?? null;
  },

  async update(db: Executor, id: string, data: Partial<NewEnrollment>) {
    await db.update(enrollments).set(data).where(eq(enrollments.id, id));
  },

  async insert(db: Executor, data: NewEnrollment) {
    const [row] = await db.insert(enrollments).values(data).returning({ id: enrollments.id });
    return row.id;
  },

  /** Re-opens an order's locked enrollments; returns their ids. */
  async unlockOrder(db: Executor, orderId: string) {
    const rows = await db
      .update(enrollments)
      .set({ status: "active", lockReason: null })
      .where(and(eq(enrollments.orderId, orderId), eq(enrollments.status, "locked")))
      .returning({ id: enrollments.id });
    return rows.map((r) => r.id);
  },

  activeInCourse(db: Executor, userId: string, courseId: string) {
    return db
      .select({ endsAt: enrollments.endsAt, lessonId: enrollments.lessonId })
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId), eq(enrollments.status, "active")));
  },
};
