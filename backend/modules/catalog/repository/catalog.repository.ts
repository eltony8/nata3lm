import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import {
  branches,
  courseBranches,
  productItems,
  products,
  courseStaff,
  courses,
  lessons,
  tracks,
  units,
  universities,
  users,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

/**
 * Public catalog reads: only published courses, only the columns a visitor may see.
 * No lesson bodies or videos here (those are gated by enrollment).
 */

const cardColumns = {
  id: courses.id,
  slug: courses.slug,
  kind: courses.kind,
  titleAr: courses.titleAr,
  titleEn: courses.titleEn,
  summaryAr: courses.summaryAr,
  summaryEn: courses.summaryEn,
  code: courses.code,
  color: courses.color,
  termLabel: courses.termLabel,
  universityId: courses.universityId,
  trackId: courses.trackId,
};

const published = eq(courses.status, "published");

export type CourseCardRow = {
  id: string;
  slug: string;
  kind: (typeof courses.$inferSelect)["kind"];
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  code: string | null;
  color: string;
  termLabel: string | null;
  universityId: string | null;
  trackId: string | null;
};

export type CardCounts = {
  lessonCounts: { courseId: string; n: number }[];
  previewCounts: { courseId: string; n: number }[];
  branchRows: { courseId: string; branchId: string }[];
  /** First teacher of each course (by name). */
  teachers: { courseId: string; name: string; image: string | null }[];
  /** Cheapest active product of each course, and whether any of its products allows installments. */
  prices: { courseId: string; price: number; oldPrice: number | null; installments: boolean }[];
  /** University name per course (university subjects only). */
  places: { courseId: string; nameAr: string; nameEn: string }[];
};

export const catalogRepository = {
  /** Lesson counts, free-preview counts and branch links for a set of courses (for cards). */
  async cardCounts(db: Executor, ids: string[]): Promise<CardCounts> {
    if (!ids.length)
      return { lessonCounts: [], previewCounts: [], branchRows: [], teachers: [], prices: [], places: [] };
    const [lessonCounts, previewCounts, branchRows, teachers, prices, places] = await Promise.all([
      db
        .select({ courseId: units.courseId, n: count() })
        .from(lessons)
        .innerJoin(units, eq(units.id, lessons.unitId))
        .where(inArray(units.courseId, ids))
        .groupBy(units.courseId),
      db
        .select({ courseId: units.courseId, n: count() })
        .from(lessons)
        .innerJoin(units, eq(units.id, lessons.unitId))
        .where(and(inArray(units.courseId, ids), eq(lessons.isFreePreview, true)))
        .groupBy(units.courseId),
      db
        .select({ courseId: courseBranches.courseId, branchId: courseBranches.branchId })
        .from(courseBranches)
        .where(inArray(courseBranches.courseId, ids)),
      db
        .selectDistinctOn([courseStaff.courseId], {
          courseId: courseStaff.courseId,
          name: users.name,
          image: users.image,
        })
        .from(courseStaff)
        .innerJoin(users, eq(users.id, courseStaff.userId))
        .where(and(inArray(courseStaff.courseId, ids), eq(courseStaff.role, "teacher")))
        .orderBy(courseStaff.courseId, asc(users.name)),
      db
        .select({
          courseId: productItems.courseId,
          price: sql<number>`min(${products.priceHalalas})::int`,
          oldPrice: sql<number | null>`min(${products.oldPriceHalalas})::int`,
          installments: sql<boolean>`bool_or(${products.installmentsAllowed})`,
        })
        .from(productItems)
        .innerJoin(products, eq(products.id, productItems.productId))
        .where(and(inArray(productItems.courseId, ids), eq(products.active, true), isNull(productItems.lessonId)))
        .groupBy(productItems.courseId),
      db
        .select({ courseId: courses.id, nameAr: universities.nameAr, nameEn: universities.nameEn })
        .from(courses)
        .innerJoin(universities, eq(universities.id, courses.universityId))
        .where(inArray(courses.id, ids)),
    ]);
    return { lessonCounts, previewCounts, branchRows, teachers, prices, places };
  },

  activeUniversities(db: Executor) {
    return db.select().from(universities).where(eq(universities.active, true)).orderBy(asc(universities.nameAr));
  },

  publishedCountsByUniversity(db: Executor) {
    return db
      .select({ universityId: courses.universityId, n: count() })
      .from(courses)
      .where(published)
      .groupBy(courses.universityId);
  },

  async findActiveUniversity(db: Executor, slug: string) {
    const [row] = await db
      .select()
      .from(universities)
      .where(and(eq(universities.slug, slug), eq(universities.active, true)));
    return row ?? null;
  },

  activeBranchesOf(db: Executor, universityId: string) {
    return db
      .select({ id: branches.id, slug: branches.slug, nameAr: branches.nameAr, nameEn: branches.nameEn })
      .from(branches)
      .where(and(eq(branches.universityId, universityId), eq(branches.active, true)))
      .orderBy(asc(branches.nameAr));
  },

  publishedCardsOfUniversity(db: Executor, universityId: string): Promise<CourseCardRow[]> {
    return db
      .select(cardColumns)
      .from(courses)
      .where(and(eq(courses.universityId, universityId), published))
      .orderBy(asc(courses.titleAr));
  },

  async findActiveTrack(db: Executor, slug: string) {
    const [row] = await db
      .select()
      .from(tracks)
      .where(and(eq(tracks.slug, slug), eq(tracks.active, true)));
    return row ?? null;
  },

  publishedCardsOfTrack(db: Executor, trackId: string): Promise<CourseCardRow[]> {
    return db
      .select(cardColumns)
      .from(courses)
      .where(and(eq(courses.trackId, trackId), published))
      .orderBy(asc(courses.titleAr));
  },

  /** Published courses whose title or code contains `like` (an escaped ILIKE pattern). */
  searchCards(db: Executor, like: string): Promise<CourseCardRow[]> {
    return db
      .select(cardColumns)
      .from(courses)
      .where(and(published, or(ilike(courses.titleAr, like), ilike(courses.titleEn, like), ilike(courses.code, like))))
      .orderBy(asc(courses.titleAr))
      .limit(30);
  },

  /** Most-joined published courses (active enrollments), newest first when tied. */
  mostJoinedCards(db: Executor, limit: number): Promise<CourseCardRow[]> {
    const joined = sql`(select count(distinct e.user_id) from enrollments e where e.course_id = ${courses.id} and e.status = 'active')`;
    return db
      .select(cardColumns)
      .from(courses)
      .where(published)
      .orderBy(desc(joined), desc(courses.publishedAt))
      .limit(limit);
  },

  /** All published courses, optionally only those with a free preview lesson. A→Z by Arabic title. */
  publishedCards(db: Executor, freeOnly: boolean): Promise<CourseCardRow[]> {
    return db
      .select(cardColumns)
      .from(courses)
      .where(
        and(
          published,
          freeOnly
            ? sql`exists (select 1 from lessons l join units u on u.id = l.unit_id where u.course_id = ${courses.id} and l.is_free_preview)`
            : undefined,
        ),
      )
      .orderBy(asc(courses.titleAr))
      .limit(300);
  },

  publishedCardsByIds(db: Executor, ids: string[]): Promise<CourseCardRow[]> {
    if (!ids.length) return Promise.resolve([]);
    return db
      .select(cardColumns)
      .from(courses)
      .where(and(published, inArray(courses.id, ids)));
  },

  /** Admin picker: every published course with its university or track name. */
  publishedWithPlace(db: Executor) {
    return db
      .select({
        id: courses.id,
        titleAr: courses.titleAr,
        titleEn: courses.titleEn,
        code: courses.code,
        color: courses.color,
        placeAr: sql<string | null>`coalesce(${universities.nameAr}, ${tracks.nameAr})`,
        placeEn: sql<string | null>`coalesce(${universities.nameEn}, ${tracks.nameEn})`,
      })
      .from(courses)
      .leftJoin(universities, eq(universities.id, courses.universityId))
      .leftJoin(tracks, eq(tracks.id, courses.trackId))
      .where(published)
      .orderBy(asc(courses.titleAr));
  },

  /* ───── Course landing page ───── */

  async findPublishedCourse(db: Executor, slug: string) {
    const [row] = await db
      .select()
      .from(courses)
      .where(and(eq(courses.slug, slug), published));
    return row ?? null;
  },

  unitsOf(db: Executor, courseId: string) {
    return db.select().from(units).where(eq(units.courseId, courseId)).orderBy(asc(units.position));
  },

  teachersOf(db: Executor, courseId: string) {
    return db
      .select({ id: users.id, name: users.name, image: users.image })
      .from(courseStaff)
      .innerJoin(users, eq(users.id, courseStaff.userId))
      .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.role, "teacher")));
  },

  async findUniversity(db: Executor, id: string) {
    const [row] = await db.select().from(universities).where(eq(universities.id, id));
    return row ?? null;
  },

  async findTrack(db: Executor, id: string) {
    const [row] = await db.select().from(tracks).where(eq(tracks.id, id));
    return row ?? null;
  },

  branchesOfCourse(db: Executor, courseId: string) {
    return db
      .select({ id: branches.id, nameAr: branches.nameAr, nameEn: branches.nameEn })
      .from(courseBranches)
      .innerJoin(branches, eq(branches.id, courseBranches.branchId))
      .where(eq(courseBranches.courseId, courseId));
  },

  /** Lesson titles for an outline (no bodies or videos). */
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
      })
      .from(lessons)
      .where(inArray(lessons.unitId, unitIds))
      .orderBy(asc(lessons.position));
  },
};
