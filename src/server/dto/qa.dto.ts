import { z } from "zod";

/** Lesson Q&A (FR-092): inputs and the thread shown under a lesson. */

export const qaBodyInput = z.string().trim().min(3).max(4000);
export const questionIdInput = z.uuid();

export const hideInput = z.object({
  target: z.enum(["question", "answer"]),
  id: z.uuid(),
  hidden: z.boolean(),
});
export type HideInput = z.infer<typeof hideInput>;

export type QaAnswerDto = {
  id: string;
  body: string;
  authorName: string;
  byStaff: boolean;
  mine: boolean;
  hidden: boolean;
  createdAt: Date;
};

export type QaQuestionDto = {
  id: string;
  body: string;
  authorName: string;
  mine: boolean;
  hidden: boolean;
  answered: boolean;
  createdAt: Date;
  answers: QaAnswerDto[];
};

export type QaThreadDto = { canModerate: boolean; questions: QaQuestionDto[] };

export type QaInboxItemDto = {
  id: string;
  body: string;
  createdAt: Date;
  authorName: string;
  lessonSlug: string;
  lessonTitleAr: string;
  lessonTitleEn: string;
  courseSlug: string;
  courseTitleAr: string;
  courseTitleEn: string;
};
