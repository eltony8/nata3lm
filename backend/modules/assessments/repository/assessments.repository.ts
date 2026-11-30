import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { assessments, attempts, courseStaff, courses, files, questions, submissions, users } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type AssessmentRow = typeof assessments.$inferSelect;
export type AssessmentValues = Omit<typeof assessments.$inferInsert, "id">;
export type CourseRow = typeof courses.$inferSelect;
export type AttemptRow = typeof attempts.$inferSelect;
export type QuestionRow = typeof questions.$inferSelect;
export type SubmissionRow = typeof submissions.$inferSelect;

const NO_ID = "00000000-0000-0000-0000-000000000000";

/** Quizzes, exams and assignments: questions, attempts and file submissions. */
export const assessmentsRepository = {
  async findWithCourse(db: Executor, assessmentId: string) {
    const [row] = await db
      .select({ a: assessments, course: courses })
      .from(assessments)
      .innerJoin(courses, eq(courses.id, assessments.courseId))
      .where(eq(assessments.id, assessmentId));
    return row ?? null;
  },

  async findById(db: Executor, id: string) {
    const [row] = await db.select().from(assessments).where(eq(assessments.id, id));
    return row ?? null;
  },

  async insert(db: Executor, values: AssessmentValues) {
    const [row] = await db.insert(assessments).values(values).returning();
    return row;
  },

  async update(db: Executor, id: string, values: Partial<AssessmentValues>) {
    const [row] = await db.update(assessments).set(values).where(eq(assessments.id, id)).returning();
    return row;
  },

  async staffRole(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .select({ role: courseStaff.role })
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
    return row?.role ?? null;
  },

  async staffCourseIds(db: Executor, userId: string) {
    const rows = await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, userId));
    return rows.map((r) => r.id);
  },

  async courseStatus(db: Executor, courseId: string) {
    const [row] = await db.select({ status: courses.status }).from(courses).where(eq(courses.id, courseId));
    return row?.status ?? null;
  },

  async courseSummary(db: Executor, courseId: string) {
    const [row] = await db
      .select({ id: courses.id, slug: courses.slug, titleAr: courses.titleAr, titleEn: courses.titleEn })
      .from(courses)
      .where(eq(courses.id, courseId));
    return row ?? null;
  },

  publishedOfCourse(db: Executor, courseId: string) {
    return db
      .select()
      .from(assessments)
      .where(and(eq(assessments.courseId, courseId), eq(assessments.published, true)))
      .orderBy(asc(assessments.createdAt));
  },

  allOfCourse(db: Executor, courseId: string) {
    return db.select().from(assessments).where(eq(assessments.courseId, courseId)).orderBy(asc(assessments.createdAt));
  },

  async passBps(db: Executor, assessmentId: string) {
    const [row] = await db
      .select({ passBps: assessments.passBps })
      .from(assessments)
      .where(eq(assessments.id, assessmentId));
    return row?.passBps ?? null;
  },

  /* ───── Questions ───── */

  async updateQuestion(
    db: Executor,
    assessmentId: string,
    questionId: string,
    data: Partial<typeof questions.$inferInsert>,
  ) {
    await db
      .update(questions)
      .set(data)
      .where(and(eq(questions.id, questionId), eq(questions.assessmentId, assessmentId)));
  },

  async countQuestions(db: Executor, assessmentId: string) {
    const [row] = await db.select({ n: count() }).from(questions).where(eq(questions.assessmentId, assessmentId));
    return row?.n ?? 0;
  },

  async insertQuestion(db: Executor, data: typeof questions.$inferInsert) {
    const [row] = await db.insert(questions).values(data).returning({ id: questions.id });
    return row;
  },

  async findQuestion(db: Executor, id: string) {
    const [row] = await db.select().from(questions).where(eq(questions.id, id));
    return row ?? null;
  },

  async deleteQuestion(db: Executor, id: string) {
    await db.delete(questions).where(eq(questions.id, id));
  },

  questionsOf(db: Executor, assessmentId: string) {
    return db.select().from(questions).where(eq(questions.assessmentId, assessmentId)).orderBy(asc(questions.position));
  },

  /** Student-safe columns only: never the answer or the explanation (INV-9). */
  safeQuestionsOf(db: Executor, assessmentId: string) {
    return db
      .select({
        id: questions.id,
        type: questions.type,
        promptEn: questions.promptEn,
        promptAr: questions.promptAr,
        data: questions.data,
        points: questions.points,
      })
      .from(questions)
      .where(eq(questions.assessmentId, assessmentId));
  },

  questionsByIds(db: Executor, ids: string[]) {
    return db
      .select()
      .from(questions)
      .where(inArray(questions.id, ids.length ? ids : [NO_ID]));
  },

  /* ───── Attempts ───── */

  attemptsOf(db: Executor, assessmentId: string, userId: string) {
    return db
      .select()
      .from(attempts)
      .where(and(eq(attempts.assessmentId, assessmentId), eq(attempts.userId, userId)))
      .orderBy(desc(attempts.startedAt));
  },

  async insertAttempt(db: Executor, data: typeof attempts.$inferInsert) {
    const [row] = await db.insert(attempts).values(data).returning({ id: attempts.id });
    return row.id;
  },

  async updateAttempt(db: Executor, id: string, data: Partial<typeof attempts.$inferInsert>) {
    await db.update(attempts).set(data).where(eq(attempts.id, id));
  },

  async findAttempt(db: Executor, id: string) {
    const [row] = await db.select().from(attempts).where(eq(attempts.id, id));
    return row ?? null;
  },

  /** Locks the attempt row until the transaction ends. */
  async findAttemptForUpdate(tx: Executor, id: string) {
    const [row] = await tx.select().from(attempts).where(eq(attempts.id, id)).for("update");
    return row ?? null;
  },

  async expiredOpenAttemptIds(db: Executor, now: Date) {
    const rows = await db
      .select({ id: attempts.id })
      .from(attempts)
      .where(and(isNull(attempts.submittedAt), isNotNull(attempts.deadlineAt), lte(attempts.deadlineAt, now)));
    return rows.map((r) => r.id);
  },

  submittedAttemptsForAssessment(db: Executor, assessmentId: string) {
    return db
      .select({
        attempt: attempts,
        studentName: users.name,
        studentEmail: users.email,
      })
      .from(attempts)
      .innerJoin(users, eq(users.id, attempts.userId))
      .where(and(eq(attempts.assessmentId, assessmentId), isNotNull(attempts.submittedAt)))
      .orderBy(desc(attempts.submittedAt));
  },

  /* ───── Submissions ───── */

  async findFile(db: Executor, id: string) {
    const [row] = await db.select().from(files).where(eq(files.id, id));
    return row ?? null;
  },

  async findSubmission(db: Executor, id: string) {
    const [row] = await db.select().from(submissions).where(eq(submissions.id, id));
    return row ?? null;
  },

  async submissionOf(db: Executor, assessmentId: string, userId: string) {
    const [row] = await db
      .select()
      .from(submissions)
      .where(and(eq(submissions.assessmentId, assessmentId), eq(submissions.userId, userId)));
    return row ?? null;
  },

  async submissionWithFileName(db: Executor, assessmentId: string, userId: string) {
    const [row] = await db
      .select({ s: submissions, fileName: files.originalName })
      .from(submissions)
      .leftJoin(files, eq(files.id, submissions.fileId))
      .where(and(eq(submissions.assessmentId, assessmentId), eq(submissions.userId, userId)));
    return row ?? null;
  },

  async insertSubmission(db: Executor, data: typeof submissions.$inferInsert) {
    const [row] = await db.insert(submissions).values(data).returning({ id: submissions.id });
    return row;
  },

  async updateSubmission(db: Executor, id: string, data: Partial<typeof submissions.$inferInsert>) {
    const [row] = await db
      .update(submissions)
      .set(data)
      .where(eq(submissions.id, id))
      .returning({ id: submissions.id });
    return row;
  },

  async countUngraded(db: Executor, assessmentId: string) {
    const [row] = await db
      .select({ p: count() })
      .from(submissions)
      .where(and(eq(submissions.assessmentId, assessmentId), isNull(submissions.gradedAt)));
    return row?.p ?? 0;
  },

  /** Ungraded submissions (in `courseIds`, or everywhere when null), oldest first. */
  toGrade(db: Executor, courseIds: string[] | null) {
    return db
      .select({
        submission: submissions,
        assessment: {
          id: assessments.id,
          titleAr: assessments.titleAr,
          titleEn: assessments.titleEn,
          maxScore: assessments.maxScore,
          courseId: assessments.courseId,
        },
        studentName: users.name,
        courseTitleAr: courses.titleAr,
        courseTitleEn: courses.titleEn,
        fileName: files.originalName,
      })
      .from(submissions)
      .innerJoin(assessments, eq(assessments.id, submissions.assessmentId))
      .innerJoin(users, eq(users.id, submissions.userId))
      .innerJoin(courses, eq(courses.id, assessments.courseId))
      .leftJoin(files, eq(files.id, submissions.fileId))
      .where(and(isNull(submissions.gradedAt), courseIds ? inArray(assessments.courseId, courseIds) : undefined))
      .orderBy(asc(submissions.submittedAt))
      .limit(200);
  },
};
