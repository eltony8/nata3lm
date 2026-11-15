import { z } from "zod";

/** Progress, history and favorites (FR-090, FR-091). */

export const progressInput = z.object({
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
export type ProgressInput = z.infer<typeof progressInput>;

export const lessonIdInput = z.uuid();

export type LessonRefDto = { id: string; slug: string; titleAr: string; titleEn: string; unitId: string };

export type ProgressResultDto = { completed: boolean; videoBps: number; readBps: number; positionSec: number };

export type ProgressSummaryDto = {
  totalLessons: number;
  completedLessons: number;
  percent: number;
  continueLesson: LessonRefDto | null;
  lastViewedAt: Date | null;
};

export type LessonProgressDto = {
  lessonId: string;
  completed: boolean;
  videoBps: number;
  readBps: number;
  positionSec: number;
};

export type CourseProgressDto = ProgressSummaryDto & { lessons: LessonProgressDto[] };

export type MyLearningItemDto = ProgressSummaryDto & {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  color: string;
  groupLink: string | null;
  locked: boolean;
  endsAt: Date | null;
};

export type HistoryItemDto = {
  lessonId: string;
  lessonSlug: string;
  lessonTitleAr: string;
  lessonTitleEn: string;
  courseSlug: string;
  courseTitleAr: string;
  courseTitleEn: string;
  viewedAt: Date;
  completed: boolean;
  videoBps: number;
  positionSec: number;
};

export type FavoriteItemDto = {
  lessonId: string;
  lessonSlug: string;
  lessonTitleAr: string;
  lessonTitleEn: string;
  courseSlug: string;
  courseTitleAr: string;
  courseTitleEn: string;
  addedAt: Date;
};
