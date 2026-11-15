import type { LessonProgressDto, LessonRefDto } from "@/server/modules/engagement/dto/engagement.dto";
import type { ProgressRow } from "@/server/modules/engagement/repository/engagement.repository";

/** Progress rows → per-lesson progress for a course (missing rows mean "not started"). */
export const engagementMapper = {
  toLessonProgress(ordered: LessonRefDto[], progress: ProgressRow[]): LessonProgressDto[] {
    const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
    return ordered.map((l) => {
      const p = byLesson.get(l.id);
      return {
        lessonId: l.id,
        completed: Boolean(p?.completedAt),
        videoBps: p?.videoBps ?? 0,
        readBps: p?.readBps ?? 0,
        positionSec: p?.positionSec ?? 0,
      };
    });
  },
};
