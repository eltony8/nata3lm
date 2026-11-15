import { and, eq, gt, isNull, or } from "drizzle-orm";
import { enrollments } from "@/server/entities";
import type { Executor } from "./types";

export type EnrollmentRow = typeof enrollments.$inferSelect;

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
};
