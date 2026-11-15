import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { courses, enrollments, favorites, lessonProgress, lessons, units } from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/permissions";
import { award, awardDailyActivity } from "./loyalty.service";
import { lessonAccess, lessonContext, type Viewer } from "./lessons.service";

/** Progress, "continue where you left off", watch history and favorites (FR-090, FR-091). */

const DONE_BPS = 9000; // 90% watched or read counts as done

/* ───────────── Progress (FR-090) ───────────── */

const progressInput = z.object({
  /** Current video position in seconds. */
  positionSec: z
    .number()
    .int()
    .min(0)
    .max(24 * 3600)
    .optional(),
  /** Seconds actually watched since the last report (the client sends every ~15 s). */
  watchedSec: z.number().int().min(0).max(120).optional(),
  /** Furthest share of the video / text reached, in basis points. */
  videoBps: z.number().int().min(0).max(10_000).optional(),
  readBps: z.number().int().min(0).max(10_000).optional(),
  checkPassed: z.boolean().optional(),
  /** The student pressed "mark as done". */
  complete: z.boolean().optional(),
});

/**
 * Saves the viewer's progress on a lesson. Needs sign-in and access (RULE-012: free previews are
 * open to read, but saving progress needs an account). Shares only grow (a re-watch never lowers them).
 * A lesson completes when its video (if any) is ≥ 90% watched and its text (if any) ≥ 90% read
 * or its check passed, or when the student marks it done.
 */
export async function recordProgress(db: Db, viewer: Viewer, lessonId: string, input: unknown, now = new Date()) {
  if (!viewer) throw new ForbiddenError("self");
  const data = progressInput.parse(input);
  const { lesson, course } = await lessonContext(db, lessonId);
  if (!(await lessonAccess(db, viewer, lesson, course))) throw new ForbiddenError("self");

  const [prev] = await db
    .select()
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, viewer.id), eq(lessonProgress.lessonId, lessonId)));
  const videoBps = Math.max(prev?.videoBps ?? 0, data.videoBps ?? 0);
  const readBps = Math.max(prev?.readBps ?? 0, data.readBps ?? 0);
  const checkPassed = (prev?.checkPassed ?? false) || Boolean(data.checkPassed);
  const videoDone = !lesson.video || videoBps >= DONE_BPS;
  const textDone = !lesson.body || readBps >= DONE_BPS || checkPassed;
  const completedAt = prev?.completedAt ?? (data.complete || (videoDone && textDone) ? now : null);
  const row = {
    videoSeconds: (prev?.videoSeconds ?? 0) + (data.watchedSec ?? 0),
    videoBps,
    readBps,
    checkPassed,
    positionSec: data.positionSec ?? prev?.positionSec ?? 0,
    lastViewedAt: now,
    completedAt,
  };
  await db
    .insert(lessonProgress)
    .values({ userId: viewer.id, lessonId, ...row })
    .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: row });
  // Loyalty: once per lesson when it first completes, and once per active day.
  if (completedAt && !prev?.completedAt) await award(db, viewer.id, "lesson_completed", lessonId);
  await awardDailyActivity(db, viewer.id, now);
  return { completed: Boolean(completedAt), videoBps, readBps, positionSec: row.positionSec };
}

/** Lessons of a course in reading order (units, then lessons). */
async function courseLessons(db: Db, courseId: string) {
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
}

type LessonRef = Awaited<ReturnType<typeof courseLessons>>[number];
type ProgressRow = typeof lessonProgress.$inferSelect;

/**
 * Where to continue: the most recently opened lesson if it isn't done, otherwise the first
 * unfinished lesson after it (then from the start). Null when everything is done.
 */
export function pickContinueLesson(ordered: LessonRef[], progress: ProgressRow[]): LessonRef | null {
  if (!ordered.length) return null;
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  const last = [...progress].sort((a, b) => b.lastViewedAt.getTime() - a.lastViewedAt.getTime())[0];
  const start = last
    ? Math.max(
        0,
        ordered.findIndex((l) => l.id === last.lessonId),
      )
    : 0;
  for (let i = 0; i < ordered.length; i++) {
    const l = ordered[(start + i) % ordered.length];
    if (!byLesson.get(l.id)?.completedAt) return l;
  }
  return null;
}

function summarize(ordered: LessonRef[], progress: ProgressRow[]) {
  const ids = new Set(ordered.map((l) => l.id));
  const mine = progress.filter((p) => ids.has(p.lessonId));
  const done = mine.filter((p) => p.completedAt).length;
  return {
    totalLessons: ordered.length,
    completedLessons: done,
    percent: ordered.length ? Math.round((done * 100) / ordered.length) : 0,
    continueLesson: pickContinueLesson(ordered, mine),
    lastViewedAt: mine.reduce<Date | null>((m, p) => (!m || p.lastViewedAt > m ? p.lastViewedAt : m), null),
  };
}

/** Per-lesson progress for one course (for the course page and lesson sidebar). */
export async function getCourseProgress(db: Db, actor: Actor | null, courseId: string) {
  if (!actor) throw new ForbiddenError("self");
  const ordered = await courseLessons(db, courseId);
  const progress = ordered.length
    ? await db
        .select()
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.userId, actor.id),
            inArray(
              lessonProgress.lessonId,
              ordered.map((l) => l.id),
            ),
          ),
        )
    : [];
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  return {
    ...summarize(ordered, progress),
    lessons: ordered.map((l) => {
      const p = byLesson.get(l.id);
      return {
        lessonId: l.id,
        completed: Boolean(p?.completedAt),
        videoBps: p?.videoBps ?? 0,
        readBps: p?.readBps ?? 0,
        positionSec: p?.positionSec ?? 0,
      };
    }),
  };
}

/** "My learning": every course the student can study now, with progress and where to continue. */
export async function listMyLearning(db: Db, actor: Actor | null, now = new Date()) {
  if (!actor) throw new ForbiddenError("self");
  const rows = await db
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
        eq(enrollments.userId, actor.id),
        inArray(enrollments.status, ["active", "locked"]),
        or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now)),
      ),
    )
    .orderBy(courses.id, asc(enrollments.status)); // "active" sorts before "locked"
  if (!rows.length) return [];
  const progress = await db.select().from(lessonProgress).where(eq(lessonProgress.userId, actor.id));
  const out = [];
  for (const r of rows) {
    const ordered = await courseLessons(db, r.course.id);
    out.push({
      ...r.course,
      // Group link only for students who can study now (FR-094).
      groupLink: r.status === "active" ? r.course.groupLink : null,
      locked: r.status === "locked",
      endsAt: r.endsAt,
      ...summarize(ordered, progress),
    });
  }
  return out.sort((a, b) => (b.lastViewedAt?.getTime() ?? 0) - (a.lastViewedAt?.getTime() ?? 0));
}

/* ───────────── History (FR-091) ───────────── */

export async function listHistory(db: Db, actor: Actor | null, limit = 30) {
  if (!actor) throw new ForbiddenError("self");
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
    .where(eq(lessonProgress.userId, actor.id))
    .orderBy(desc(lessonProgress.lastViewedAt))
    .limit(Math.min(Math.max(limit, 1), 100));
}

export async function clearHistory(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  // History is the progress table: clearing keeps completion but drops "recently viewed" order.
  await db
    .update(lessonProgress)
    .set({ lastViewedAt: new Date(0) })
    .where(eq(lessonProgress.userId, actor.id));
  return { cleared: true };
}

/* ───────────── Favorites (FR-091) ───────────── */

/** Adds or removes a favorite. Only lessons the viewer can open (incl. free previews). */
export async function setFavorite(db: Db, viewer: Viewer, lessonId: string, on: boolean) {
  if (!viewer) throw new ForbiddenError("self");
  const id = z.uuid().parse(lessonId);
  if (on) {
    const { lesson, course } = await lessonContext(db, id);
    if (!(await lessonAccess(db, viewer, lesson, course))) throw new ForbiddenError("self");
    await db.insert(favorites).values({ userId: viewer.id, lessonId: id }).onConflictDoNothing();
  } else {
    await db.delete(favorites).where(and(eq(favorites.userId, viewer.id), eq(favorites.lessonId, id)));
  }
  return { favorite: on };
}

export async function listFavorites(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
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
    .where(eq(favorites.userId, actor.id))
    .orderBy(desc(favorites.createdAt));
}

export async function isFavorite(db: Db, actor: Actor | null, lessonId: string) {
  if (!actor) return false;
  const [row] = await db
    .select({ id: favorites.lessonId })
    .from(favorites)
    .where(and(eq(favorites.userId, actor.id), eq(favorites.lessonId, lessonId)));
  return Boolean(row);
}
