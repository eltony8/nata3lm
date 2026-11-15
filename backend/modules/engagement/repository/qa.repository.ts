import { and, asc, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { courseStaff, courses, lessonAnswers, lessonQuestions, lessons, users } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type QuestionRow = typeof lessonQuestions.$inferSelect;
export type AnswerRow = typeof lessonAnswers.$inferSelect;
export type QuestionWithAuthor = { q: QuestionRow; authorName: string };
export type AnswerWithAuthor = { a: AnswerRow; authorName: string };

/** Lesson questions and answers. */
export const qaRepository = {
  async staffIds(db: Executor, courseId: string) {
    const rows = await db
      .select({ id: courseStaff.userId })
      .from(courseStaff)
      .where(eq(courseStaff.courseId, courseId));
    return rows.map((r) => r.id);
  },

  async staffCourseIds(db: Executor, userId: string) {
    const rows = await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, userId));
    return rows.map((r) => r.id);
  },

  questionsOfLesson(db: Executor, lessonId: string, includeHidden: boolean): Promise<QuestionWithAuthor[]> {
    return db
      .select({ q: lessonQuestions, authorName: users.name })
      .from(lessonQuestions)
      .innerJoin(users, eq(users.id, lessonQuestions.authorId))
      .where(and(eq(lessonQuestions.lessonId, lessonId), includeHidden ? undefined : isNull(lessonQuestions.hiddenAt)))
      .orderBy(desc(lessonQuestions.createdAt))
      .limit(200);
  },

  answersOf(db: Executor, questionIds: string[], includeHidden: boolean): Promise<AnswerWithAuthor[]> {
    if (!questionIds.length) return Promise.resolve([]);
    return db
      .select({ a: lessonAnswers, authorName: users.name })
      .from(lessonAnswers)
      .innerJoin(users, eq(users.id, lessonAnswers.authorId))
      .where(
        and(inArray(lessonAnswers.questionId, questionIds), includeHidden ? undefined : isNull(lessonAnswers.hiddenAt)),
      )
      .orderBy(asc(lessonAnswers.createdAt));
  },

  async countQuestionsSince(db: Executor, authorId: string, since: Date) {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(lessonQuestions)
      .where(and(eq(lessonQuestions.authorId, authorId), gt(lessonQuestions.createdAt, since)));
    return row?.n ?? 0;
  },

  async insertQuestion(db: Executor, data: typeof lessonQuestions.$inferInsert) {
    const [row] = await db.insert(lessonQuestions).values(data).returning();
    return row;
  },

  async findQuestion(db: Executor, id: string) {
    const [row] = await db.select().from(lessonQuestions).where(eq(lessonQuestions.id, id));
    return row ?? null;
  },

  async setAnsweredAt(db: Executor, id: string, at: Date | null) {
    await db.update(lessonQuestions).set({ answeredAt: at }).where(eq(lessonQuestions.id, id));
  },

  async insertAnswer(db: Executor, data: typeof lessonAnswers.$inferInsert) {
    const [row] = await db.insert(lessonAnswers).values(data).returning({ id: lessonAnswers.id });
    return row;
  },

  /** The lesson an answer belongs to (through its question). */
  async lessonOfAnswer(db: Executor, answerId: string) {
    const [row] = await db
      .select({ lessonId: lessonQuestions.lessonId })
      .from(lessonAnswers)
      .innerJoin(lessonQuestions, eq(lessonQuestions.id, lessonAnswers.questionId))
      .where(eq(lessonAnswers.id, answerId));
    return row?.lessonId ?? null;
  },

  async setQuestionHidden(db: Executor, id: string, hiddenAt: Date | null, hiddenBy: string | null) {
    await db.update(lessonQuestions).set({ hiddenAt, hiddenBy }).where(eq(lessonQuestions.id, id));
  },

  async setAnswerHidden(db: Executor, id: string, hiddenAt: Date | null) {
    await db.update(lessonAnswers).set({ hiddenAt }).where(eq(lessonAnswers.id, id));
  },

  /** Unanswered, visible questions (in `courseIds`, or everywhere when null), oldest first. */
  inbox(db: Executor, courseIds: string[] | null) {
    return db
      .select({
        id: lessonQuestions.id,
        body: lessonQuestions.body,
        createdAt: lessonQuestions.createdAt,
        authorName: users.name,
        lessonSlug: lessons.slug,
        lessonTitleAr: lessons.titleAr,
        lessonTitleEn: lessons.titleEn,
        courseSlug: courses.slug,
        courseTitleAr: courses.titleAr,
        courseTitleEn: courses.titleEn,
      })
      .from(lessonQuestions)
      .innerJoin(users, eq(users.id, lessonQuestions.authorId))
      .innerJoin(lessons, eq(lessons.id, lessonQuestions.lessonId))
      .innerJoin(courses, eq(courses.id, lessonQuestions.courseId))
      .where(
        and(
          isNull(lessonQuestions.answeredAt),
          isNull(lessonQuestions.hiddenAt),
          courseIds ? inArray(lessonQuestions.courseId, courseIds) : undefined,
        ),
      )
      .orderBy(asc(lessonQuestions.createdAt))
      .limit(200);
  },
};
