import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { courses, enrollments, favorites, lessonProgress, lessons, units } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type ProgressRow = typeof lessonProgress.$inferSelect;
export type ProgressFields = Omit<typeof lessonProgress.$inferInsert, "userId" | "lessonId">;

/** Lesson progress (also the watch history) and favorites. */
export const engagementRepository = {
  async findProgress(db: Executor, userId: string, lessonId: string) {
    const [row] = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)));
    return row ?? null;
  },

  async upsertProgress(db: Executor, userId: string, lessonId: string, row: ProgressFields) {
    await db
      .insert(lessonProgress)
      .values({ userId, lessonId, ...row })
      .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: row });
  },

  progressOf(db: Executor, userId: string, lessonIds?: string[]) {
    if (lessonIds && !lessonIds.length) return Promise.resolve([] as ProgressRow[]);
    return db
      .select()
      .from(lessonProgress)
      .where(
        and(eq(lessonProgress.userId, userId), lessonIds ? inArray(lessonProgress.lessonId, lessonIds) : undefined),
      );
  },

  /** Lessons of a course in reading order (units, then lessons). */
  courseLessons(db: Executor, courseId: string) {
    return db
      .select({
        id: lessons.id,
        slug: lessons.slug,
        titleAr: lessons.titleAr,
        titleEn: lessons.titleEn,
        unitId: lessons.unitId,
      })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(units.courseId, courseId))
      .orderBy(asc(units.position), asc(lessons.position));
  },

  /** One row per course the user can study (an active enrollment wins over a locked one). */
  studyableCourses(db: Executor, userId: string, now: Date) {
    return db
      .selectDistinctOn([courses.id], {
        course: {
          id: courses.id,
          slug: courses.slug,
          titleAr: courses.titleAr,
          titleEn: courses.titleEn,
          color: courses.color,
          groupLink: courses.groupLink,
        },
        status: enrollments.status,
        endsAt: enrollments.endsAt,
      })
      .from(enrollments)
      .innerJoin(courses, eq(courses.id, enrollments.courseId))
      .where(
        and(
          eq(enrollments.userId, userId),
          inArray(enrollments.status, ["active", "locked"]),
          or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now)),
        ),
      )
      .orderBy(courses.id, asc(enrollments.status)); // "active" sorts before "locked"
  },

  history(db: Executor, userId: string, limit: number) {
    return db
      .select({
        lessonId: lessons.id,
        lessonSlug: lessons.slug,
        lessonTitleAr: lessons.titleAr,
        lessonTitleEn: lessons.titleEn,
        courseSlug: courses.slug,
        courseTitleAr: courses.titleAr,
        courseTitleEn: courses.titleEn,
        viewedAt: lessonProgress.lastViewedAt,
        completed: sql<boolean>`${lessonProgress.completedAt} is not null`,
        videoBps: lessonProgress.videoBps,
        positionSec: lessonProgress.positionSec,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .innerJoin(units, eq(units.id, lessons.unitId))
      .innerJoin(courses, eq(courses.id, units.courseId))
      .where(eq(lessonProgress.userId, userId))
      .orderBy(desc(lessonProgress.lastViewedAt))
      .limit(limit);
  },

  /** Clearing history keeps completion but drops the "recently viewed" order. */
  async resetLastViewed(db: Executor, userId: string) {
    await db
      .update(lessonProgress)
      .set({ lastViewedAt: new Date(0) })
      .where(eq(lessonProgress.userId, userId));
  },

  async addFavorite(db: Executor, userId: string, lessonId: string) {
    await db.insert(favorites).values({ userId, lessonId }).onConflictDoNothing();
  },

  async removeFavorite(db: Executor, userId: string, lessonId: string) {
    await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.lessonId, lessonId)));
  },

  favorites(db: Executor, userId: string) {
    return db
      .select({
        lessonId: lessons.id,
        lessonSlug: lessons.slug,
        lessonTitleAr: lessons.titleAr,
        lessonTitleEn: lessons.titleEn,
        courseSlug: courses.slug,
        courseTitleAr: courses.titleAr,
        courseTitleEn: courses.titleEn,
        addedAt: favorites.createdAt,
      })
      .from(favorites)
      .innerJoin(lessons, eq(lessons.id, favorites.lessonId))
      .innerJoin(units, eq(units.id, lessons.unitId))
      .innerJoin(courses, eq(courses.id, units.courseId))
      .where(eq(favorites.userId, userId))
      .orderBy(desc(favorites.createdAt));
  },

  async isFavorite(db: Executor, userId: string, lessonId: string) {
    const [row] = await db
      .select({ id: favorites.lessonId })
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.lessonId, lessonId)));
    return Boolean(row);
  },
};
