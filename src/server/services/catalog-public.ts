import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import {
  branches,
  courseBranches,
  courseStaff,
  courses,
  lessons,
  tracks,
  units,
  universities,
  users,
} from "@/server/db/schema";

/**
 * Public catalog: only published courses, only fields a visitor may see.
 * No lesson bodies or videos here (those are gated by enrollment in S4/S5).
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

export type CourseCard = NonNullable<Awaited<ReturnType<typeof getTrackCatalog>>>["courses"][number];

async function withCounts<T extends { id: string }>(db: Db, rows: T[]) {
  const ids = rows.map((r) => r.id);
  if (!ids.length) return [];
  const [lessonCounts, previewCounts, branchRows] = await Promise.all([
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
    db.select().from(courseBranches).where(inArray(courseBranches.courseId, ids)),
  ]);
  return rows.map((r) => ({
    ...r,
    lessonCount: lessonCounts.find((c) => c.courseId === r.id)?.n ?? 0,
    hasFreePreview: (previewCounts.find((c) => c.courseId === r.id)?.n ?? 0) > 0,
    branchIds: branchRows.filter((b) => b.courseId === r.id).map((b) => b.branchId),
  }));
}

export async function listPublicUniversities(db: Db) {
  const [unis, counts] = await Promise.all([
    db.select().from(universities).where(eq(universities.active, true)).orderBy(asc(universities.nameAr)),
    db
      .select({ universityId: courses.universityId, n: count() })
      .from(courses)
      .where(eq(courses.status, "published"))
      .groupBy(courses.universityId),
  ]);
  return unis.map((u) => ({
    id: u.id,
    slug: u.slug,
    nameAr: u.nameAr,
    nameEn: u.nameEn,
    courseCount: counts.find((c) => c.universityId === u.id)?.n ?? 0,
  }));
}

export async function getUniversityCatalog(db: Db, slug: string) {
  const [uni] = await db
    .select()
    .from(universities)
    .where(and(eq(universities.slug, slug), eq(universities.active, true)));
  if (!uni) return null;
  const [brs, rows] = await Promise.all([
    db
      .select({ id: branches.id, slug: branches.slug, nameAr: branches.nameAr, nameEn: branches.nameEn })
      .from(branches)
      .where(and(eq(branches.universityId, uni.id), eq(branches.active, true)))
      .orderBy(asc(branches.nameAr)),
    db
      .select(cardColumns)
      .from(courses)
      .where(and(eq(courses.universityId, uni.id), eq(courses.status, "published")))
      .orderBy(asc(courses.titleAr)),
  ]);
  return {
    university: { id: uni.id, slug: uni.slug, nameAr: uni.nameAr, nameEn: uni.nameEn },
    branches: brs,
    courses: await withCounts(db, rows),
  };
}

export async function getTrackCatalog(db: Db, slug: string) {
  const [track] = await db
    .select()
    .from(tracks)
    .where(and(eq(tracks.slug, slug), eq(tracks.active, true)));
  if (!track) return null;
  const rows = await db
    .select(cardColumns)
    .from(courses)
    .where(and(eq(courses.trackId, track.id), eq(courses.status, "published")))
    .orderBy(asc(courses.titleAr));
  return {
    track: { id: track.id, slug: track.slug, nameAr: track.nameAr, nameEn: track.nameEn },
    courses: await withCounts(db, rows),
  };
}

export async function searchPublicCourses(db: Db, q: string) {
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const like = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select(cardColumns)
    .from(courses)
    .where(
      and(
        eq(courses.status, "published"),
        or(ilike(courses.titleAr, like), ilike(courses.titleEn, like), ilike(courses.code, like)),
      ),
    )
    .orderBy(asc(courses.titleAr))
    .limit(30);
  return withCounts(db, rows);
}

/** Course landing page: outline (titles only), teachers' names, free-preview flags. */
export async function getPublicCourse(db: Db, slug: string) {
  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.slug, slug), eq(courses.status, "published")));
  if (!course) return null;
  const [courseUnits, teachers, uni, track, branchRows] = await Promise.all([
    db.select().from(units).where(eq(units.courseId, course.id)).orderBy(asc(units.position)),
    db
      .select({ id: users.id, name: users.name, image: users.image })
      .from(courseStaff)
      .innerJoin(users, eq(users.id, courseStaff.userId))
      .where(and(eq(courseStaff.courseId, course.id), eq(courseStaff.role, "teacher"))),
    course.universityId
      ? db.select().from(universities).where(eq(universities.id, course.universityId))
      : Promise.resolve([]),
    course.trackId ? db.select().from(tracks).where(eq(tracks.id, course.trackId)) : Promise.resolve([]),
    db
      .select({ id: branches.id, nameAr: branches.nameAr, nameEn: branches.nameEn })
      .from(courseBranches)
      .innerJoin(branches, eq(branches.id, courseBranches.branchId))
      .where(eq(courseBranches.courseId, course.id)),
  ]);
  const unitIds = courseUnits.map((u) => u.id);
  const outline = unitIds.length
    ? await db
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
        .orderBy(asc(lessons.position))
    : [];
  return {
    course: {
      id: course.id,
      slug: course.slug,
      kind: course.kind,
      titleAr: course.titleAr,
      titleEn: course.titleEn,
      summaryAr: course.summaryAr,
      summaryEn: course.summaryEn,
      code: course.code,
      color: course.color,
      termLabel: course.termLabel,
      termEndsAt: course.termEndsAt,
    },
    university: uni[0] ? { slug: uni[0].slug, nameAr: uni[0].nameAr, nameEn: uni[0].nameEn } : null,
    track: track[0] ? { slug: track[0].slug, nameAr: track[0].nameAr, nameEn: track[0].nameEn } : null,
    branches: branchRows,
    teachers,
    units: courseUnits.map((u) => ({
      id: u.id,
      titleAr: u.titleAr,
      titleEn: u.titleEn,
      lessons: outline.filter((l) => l.unitId === u.id),
    })),
    totals: {
      lessons: outline.length,
      minutes: outline.reduce((sum, l) => sum + l.estimatedMinutes, 0),
      freePreviews: outline.filter((l) => l.isFreePreview).length,
    },
  };
}

/** Home page: the most-joined published courses (newest first when tied). */
export async function listFeaturedCourses(db: Db, limit = 6) {
  const rows = await db
    .select({
      ...cardColumns,
      joined: sql<number>`(select count(distinct e.user_id)::int from enrollments e where e.course_id = ${courses.id} and e.status = 'active')`,
    })
    .from(courses)
    .where(eq(courses.status, "published"))
    .orderBy(desc(sql`2`), desc(courses.publishedAt))
    .limit(Math.min(Math.max(limit, 1), 12));
  return withCounts(db, rows);
}

/** Home page social proof: real counts only. */
export async function platformStats(db: Db) {
  const [row] = await db.execute<{ students: number; courses: number; lessons: number; universities: number }>(sql`
    select
      (select count(*)::int from user_roles where role = 'student') as students,
      (select count(*)::int from courses where status = 'published') as courses,
      (select count(*)::int from lessons l join units u on u.id = l.unit_id join courses c on c.id = u.course_id where c.status = 'published') as lessons,
      (select count(*)::int from universities where active) as universities
  `);
  return row ?? { students: 0, courses: 0, lessons: 0, universities: 0 };
}

/** All published courses (optionally only those with a free preview lesson), A→Z by Arabic title. */
export async function listPublicCourses(db: Db, opts: { freeOnly?: boolean } = {}) {
  const rows = await db
    .select(cardColumns)
    .from(courses)
    .where(
      and(
        eq(courses.status, "published"),
        opts.freeOnly
          ? sql`exists (select 1 from lessons l join units u on u.id = l.unit_id where u.course_id = ${courses.id} and l.is_free_preview)`
          : undefined,
      ),
    )
    .orderBy(asc(courses.titleAr))
    .limit(300);
  return withCounts(db, rows);
}

/**
 * Home page subjects: the admin's hand-picked list in its order (manual mode), or the most-joined
 * (auto). Unpublished or deleted picks are skipped, so the home page never shows a hidden subject.
 */
export async function listHomeCourses(db: Db, home: { mode: "auto" | "manual"; featuredIds: string[]; limit: number }) {
  if (home.mode === "auto" || !home.featuredIds.length) return listFeaturedCourses(db, home.limit);
  const rows = await db
    .select(cardColumns)
    .from(courses)
    .where(and(eq(courses.status, "published"), inArray(courses.id, home.featuredIds)));
  const order = new Map(home.featuredIds.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  return withCounts(db, rows);
}

/** Admin picker: every published subject (id, titles, university/track name). */
export async function listCoursesForHomeAdmin(db: Db) {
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
    .where(eq(courses.status, "published"))
    .orderBy(asc(courses.titleAr));
}

/** Last `months` calendar months as "YYYY-MM", oldest first (UTC). */
export function lastMonths(now: Date, months: number) {
  const out: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

/** Home page charts: students per university (top 6) and new students per month (last 6). */
export async function homeCharts(db: Db, now = new Date()) {
  const months = lastMonths(now, 6);
  const [byUni, byMonth] = await Promise.all([
    db.execute<{ nameAr: string; nameEn: string; n: number }>(sql`
      select u.name_ar as "nameAr", u.name_en as "nameEn", count(*)::int as n
      from student_profiles p
      join universities u on u.id = p.university_id
      join user_roles r on r.user_id = p.user_id and r.role = 'student'
      where u.active
      group by u.id, u.name_ar, u.name_en
      order by n desc, u.name_ar
      limit 6`),
    db.execute<{ month: string; n: number }>(sql`
      select to_char(date_trunc('month', us.created_at at time zone 'UTC'), 'YYYY-MM') as month, count(*)::int as n
      from users us
      join user_roles r on r.user_id = us.id and r.role = 'student'
      where us.created_at >= ${`${months[0]}-01T00:00:00Z`}::timestamptz
      group by 1`),
  ]);
  const monthRows = [...byMonth];
  return {
    byUniversity: [...byUni].map((r) => ({ nameAr: r.nameAr, nameEn: r.nameEn, n: Number(r.n) })),
    byMonth: months.map((m) => ({ month: m, n: Number(monthRows.find((r) => r.month === m)?.n ?? 0) })),
  };
}
