import type { Db } from "@/server/db/client";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  lessonIdInput,
  progressInput,
  type CourseProgressDto,
  type FavoriteItemDto,
  type HistoryItemDto,
  type LessonRefDto,
  type MyLearningItemDto,
  type ProgressResultDto,
  type ProgressSummaryDto,
} from "@/server/modules/engagement/dto/engagement.dto";
import { engagementMapper } from "@/server/modules/engagement/mapper/engagement.mapper";
import {
  engagementRepository as repo,
  type ProgressRow,
} from "@/server/modules/engagement/repository/engagement.repository";
import { award, awardDailyActivity } from "@/server/modules/loyalty/service/loyalty.service";
import { lessonAccess, lessonContext, type Viewer } from "@/server/modules/lessons/service/lessons.service";

/** Progress, "continue where you left off", watch history and favorites (FR-090, FR-091). */

const DONE_BPS = 9000; // 90% watched or read counts as done

/* ───────────── Progress (FR-090) ───────────── */

/**
 * Saves the viewer's progress on a lesson. Needs sign-in and access (RULE-012: free previews are
 * open to read, but saving progress needs an account). Shares only grow (a re-watch never lowers them).
 * A lesson completes when its video (if any) is ≥ 90% watched and its text (if any) ≥ 90% read
 * or its check passed, or when the student marks it done.
 */
export async function recordProgress(
  db: Db,
  viewer: Viewer,
  lessonId: string,
  input: unknown,
  now = new Date(),
): Promise<ProgressResultDto> {
  if (!viewer) throw new ForbiddenError("self");
  const data = progressInput.parse(input);
  const { lesson, course } = await lessonContext(db, lessonId);
  if (!(await lessonAccess(db, viewer, lesson, course))) throw new ForbiddenError("self");

  const prev = await repo.findProgress(db, viewer.id, lessonId);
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
  await repo.upsertProgress(db, viewer.id, lessonId, row);
  // Loyalty: once per lesson when it first completes, and once per active day.
  if (completedAt && !prev?.completedAt) await award(db, viewer.id, "lesson_completed", lessonId);
  await awardDailyActivity(db, viewer.id, now);
  return { completed: Boolean(completedAt), videoBps, readBps, positionSec: row.positionSec };
}

/**
 * Where to continue: the most recently opened lesson if it isn't done, otherwise the first
 * unfinished lesson after it (then from the start). Null when everything is done.
 */
export function pickContinueLesson(ordered: LessonRefDto[], progress: ProgressRow[]): LessonRefDto | null {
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

function summarize(ordered: LessonRefDto[], progress: ProgressRow[]): ProgressSummaryDto {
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
export async function getCourseProgress(db: Db, actor: Actor | null, courseId: string): Promise<CourseProgressDto> {
  if (!actor) throw new ForbiddenError("self");
  const ordered = await repo.courseLessons(db, courseId);
  const progress = await repo.progressOf(
    db,
    actor.id,
    ordered.map((l) => l.id),
  );
  return { ...summarize(ordered, progress), lessons: engagementMapper.toLessonProgress(ordered, progress) };
}

/** "My learning": every course the student can study now, with progress and where to continue. */
export async function listMyLearning(db: Db, actor: Actor | null, now = new Date()): Promise<MyLearningItemDto[]> {
  if (!actor) throw new ForbiddenError("self");
  const rows = await repo.studyableCourses(db, actor.id, now);
  if (!rows.length) return [];
  const progress = await repo.progressOf(db, actor.id);
  const out: MyLearningItemDto[] = [];
  for (const r of rows) {
    const ordered = await repo.courseLessons(db, r.course.id);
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

export async function listHistory(db: Db, actor: Actor | null, limit = 30): Promise<HistoryItemDto[]> {
  if (!actor) throw new ForbiddenError("self");
  return repo.history(db, actor.id, Math.min(Math.max(limit, 1), 100));
}

export async function clearHistory(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  await repo.resetLastViewed(db, actor.id);
  return { cleared: true };
}

/* ───────────── Favorites (FR-091) ───────────── */

/** Adds or removes a favorite. Only lessons the viewer can open (incl. free previews). */
export async function setFavorite(db: Db, viewer: Viewer, lessonId: string, on: boolean) {
  if (!viewer) throw new ForbiddenError("self");
  const id = lessonIdInput.parse(lessonId);
  if (on) {
    const { lesson, course } = await lessonContext(db, id);
    if (!(await lessonAccess(db, viewer, lesson, course))) throw new ForbiddenError("self");
    await repo.addFavorite(db, viewer.id, id);
  } else {
    await repo.removeFavorite(db, viewer.id, id);
  }
  return { favorite: on };
}

export async function listFavorites(db: Db, actor: Actor | null): Promise<FavoriteItemDto[]> {
  if (!actor) throw new ForbiddenError("self");
  return repo.favorites(db, actor.id);
}

export async function isFavorite(db: Db, actor: Actor | null, lessonId: string) {
  if (!actor) return false;
  return repo.isFavorite(db, actor.id, lessonId);
}
