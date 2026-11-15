import { and, asc, count, desc, eq, inArray, isNull, max } from "drizzle-orm";
import {
  branches,
  courseBranches,
  courseStaff,
  courses,
  lessons,
  reviewRequests,
  tracks,
  units,
  universities,
  userRoles,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type CourseRow = typeof courses.$inferSelect;
export type CourseValues = Omit<typeof courses.$inferInsert, "id">;
export type UnitRow = typeof units.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;
export type StaffRow = typeof courseStaff.$inferSelect;
export type StaffRole = StaffRow["role"];

/** Courses, their units, lessons, staff, branches and review requests (management side). */
export const coursesRepository = {
  /* ───── Courses ───── */

  async findById(db: Executor, id: string) {
    const [row] = await db.select().from(courses).where(eq(courses.id, id));
    return row ?? null;
  },

  async idBySlug(db: Executor, slug: string) {
    const [row] = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, slug));
    return row?.id ?? null;
  },

  async insert(db: Executor, values: CourseValues) {
    const [row] = await db.insert(courses).values(values).returning();
    return row;
  },

  async update(db: Executor, id: string, values: Partial<CourseValues>) {
    const [row] = await db.update(courses).set(values).where(eq(courses.id, id)).returning();
    return row;
  },

  async replaceBranches(db: Executor, courseId: string, branchIds: string[]) {
    await db.delete(courseBranches).where(eq(courseBranches.courseId, courseId));
    if (branchIds.length) await db.insert(courseBranches).values(branchIds.map((branchId) => ({ courseId, branchId })));
  },

  async universityExists(db: Executor, id: string) {
    const [row] = await db.select({ id: universities.id }).from(universities).where(eq(universities.id, id));
    return Boolean(row);
  },

  async countBranchesOf(db: Executor, universityId: string, branchIds: string[]) {
    const rows = await db
      .select({ id: branches.id })
      .from(branches)
      .where(and(inArray(branches.id, branchIds), eq(branches.universityId, universityId)));
    return rows.length;
  },

  async trackExists(db: Executor, id: string) {
    const [row] = await db.select({ id: tracks.id }).from(tracks).where(eq(tracks.id, id));
    return Boolean(row);
  },

  /* ───── Staff ───── */

  async staffRole(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .select({ role: courseStaff.role })
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
    return row?.role ?? null;
  },

  async hasTeacherRole(db: Executor, userId: string) {
    const [row] = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(and(eq(userRoles.userId, userId), eq(userRoles.role, "teacher")));
    return Boolean(row);
  },

  async findStaff(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .select()
      .from(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
    return row ?? null;
  },

  async upsertStaff(
    db: Executor,
    row: { courseId: string; userId: string; role: StaffRole; revenueShareBps?: number },
  ) {
    await db
      .insert(courseStaff)
      .values(row)
      .onConflictDoUpdate({
        target: [courseStaff.courseId, courseStaff.userId],
        set: { role: row.role, revenueShareBps: row.revenueShareBps ?? 0 },
      });
  },

  async deleteStaff(db: Executor, courseId: string, userId: string) {
    const [row] = await db
      .delete(courseStaff)
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)))
      .returning();
    return row ?? null;
  },

  staffOf(db: Executor, courseId: string) {
    return db.select().from(courseStaff).where(eq(courseStaff.courseId, courseId));
  },

  async courseIdsOfStaff(db: Executor, userId: string) {
    const rows = await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, userId));
    return rows.map((r) => r.id);
  },

  /* ───── Units ───── */

  async findUnit(db: Executor, id: string) {
    const [row] = await db.select().from(units).where(eq(units.id, id));
    return row ?? null;
  },

  async lastUnitPosition(db: Executor, courseId: string) {
    const [row] = await db
      .select({ last: max(units.position) })
      .from(units)
      .where(eq(units.courseId, courseId));
    return row?.last ?? -1;
  },

  async insertUnit(db: Executor, data: typeof units.$inferInsert) {
    const [row] = await db.insert(units).values(data).returning();
    return row;
  },

  async updateUnit(db: Executor, id: string, data: Partial<typeof units.$inferInsert>) {
    const [row] = await db.update(units).set(data).where(eq(units.id, id)).returning();
    return row;
  },

  async deleteUnit(db: Executor, id: string) {
    await db.delete(units).where(eq(units.id, id));
  },

  async unitIdsOf(db: Executor, courseId: string) {
    const rows = await db.select({ id: units.id }).from(units).where(eq(units.courseId, courseId));
    return rows.map((r) => r.id);
  },

  unitsOf(db: Executor, courseId: string) {
    return db.select().from(units).where(eq(units.courseId, courseId)).orderBy(asc(units.position));
  },

  /* ───── Lessons ───── */

  async findLesson(db: Executor, id: string) {
    const [row] = await db.select().from(lessons).where(eq(lessons.id, id));
    return row ?? null;
  },

  async lastLessonPosition(db: Executor, unitId: string) {
    const [row] = await db
      .select({ last: max(lessons.position) })
      .from(lessons)
      .where(eq(lessons.unitId, unitId));
    return row?.last ?? -1;
  },

  async insertLesson(db: Executor, data: typeof lessons.$inferInsert) {
    const [row] = await db.insert(lessons).values(data).returning();
    return row;
  },

  async updateLesson(db: Executor, id: string, data: Partial<typeof lessons.$inferInsert>) {
    const [row] = await db.update(lessons).set(data).where(eq(lessons.id, id)).returning();
    return row;
  },

  async deleteLesson(db: Executor, id: string) {
    await db.delete(lessons).where(eq(lessons.id, id));
  },

  /** Ids of lessons in the course with this slug. */
  async lessonIdsWithSlug(db: Executor, courseId: string, slug: string) {
    const rows = await db
      .select({ id: lessons.id })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(and(eq(units.courseId, courseId), eq(lessons.slug, slug)));
    return rows.map((r) => r.id);
  },

  async lessonIdsOfUnits(db: Executor, unitIds: string[]) {
    if (!unitIds.length) return [];
    const rows = await db.select({ id: lessons.id }).from(lessons).where(inArray(lessons.unitId, unitIds));
    return rows.map((r) => r.id);
  },

  async countLessons(db: Executor, courseId: string) {
    const [row] = await db
      .select({ n: count() })
      .from(lessons)
      .innerJoin(units, eq(units.id, lessons.unitId))
      .where(eq(units.courseId, courseId));
    return row?.n ?? 0;
  },

  lessonOutline(db: Executor, unitIds: string[]) {
    if (!unitIds.length) return Promise.resolve([]);
    return db
      .select({
        id: lessons.id,
        unitId: lessons.unitId,
        position: lessons.position,
        slug: lessons.slug,
        titleAr: lessons.titleAr,
        titleEn: lessons.titleEn,
        isFreePreview: lessons.isFreePreview,
        estimatedMinutes: lessons.estimatedMinutes,
      })
      .from(lessons)
      .where(inArray(lessons.unitId, unitIds))
      .orderBy(asc(lessons.position));
  },

  /* ───── Review ───── */

  async insertReviewRequest(db: Executor, data: typeof reviewRequests.$inferInsert) {
    await db.insert(reviewRequests).values(data);
  },

  async latestReviewRequest(db: Executor, courseId: string) {
    const [row] = await db
      .select()
      .from(reviewRequests)
      .where(eq(reviewRequests.courseId, courseId))
      .orderBy(desc(reviewRequests.submittedAt))
      .limit(1);
    return row ?? null;
  },

  async updateReviewRequest(db: Executor, id: string, data: Partial<typeof reviewRequests.$inferInsert>) {
    await db.update(reviewRequests).set(data).where(eq(reviewRequests.id, id));
  },

  reviewRequestsOf(db: Executor, courseId: string) {
    return db
      .select()
      .from(reviewRequests)
      .where(eq(reviewRequests.courseId, courseId))
      .orderBy(desc(reviewRequests.submittedAt));
  },

  async branchIdsOf(db: Executor, courseId: string) {
    const rows = await db
      .select({ branchId: courseBranches.branchId })
      .from(courseBranches)
      .where(eq(courseBranches.courseId, courseId));
    return rows.map((r) => r.branchId);
  },

  /* ───── Dashboard lists ───── */

  managed(db: Executor, opts: { status?: CourseRow["status"]; ids?: string[] }) {
    return db
      .select({
        id: courses.id,
        slug: courses.slug,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        kind: courses.kind,
        status: courses.status,
        updatedAt: courses.updatedAt,
      })
      .from(courses)
      .where(
        and(
          opts.ids ? inArray(courses.id, opts.ids) : undefined,
          opts.status ? eq(courses.status, opts.status) : undefined,
        ),
      )
      .orderBy(desc(courses.updatedAt));
  },

  reviewQueue(db: Executor) {
    return db
      .select({
        courseId: courses.id,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        submittedAt: reviewRequests.submittedAt,
        submittedBy: reviewRequests.submittedBy,
        note: reviewRequests.note,
      })
      .from(courses)
      .innerJoin(reviewRequests, eq(reviewRequests.courseId, courses.id))
      .where(and(eq(courses.status, "in_review"), isNull(reviewRequests.decision)))
      .orderBy(asc(reviewRequests.submittedAt));
  },
};
