import { eq } from "drizzle-orm";
import { assessments, courses } from "@/server/entities";
import type { Executor } from "./types";

export type AssessmentRow = typeof assessments.$inferSelect;
export type CourseRow = typeof courses.$inferSelect;

/** Quizzes, exams and assignments. */
export const assessmentsRepository = {
  async findWithCourse(db: Executor, assessmentId: string) {
    const [row] = await db
      .select({ a: assessments, course: courses })
      .from(assessments)
      .innerJoin(courses, eq(courses.id, assessments.courseId))
      .where(eq(assessments.id, assessmentId));
    return row ?? null;
  },
};
