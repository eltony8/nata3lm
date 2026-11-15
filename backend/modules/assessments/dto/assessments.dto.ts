import { z } from "zod";

/** Quizzes, timed exams and file assignments (FR-080–FR-082): inputs. */

export const assessmentInput = z
  .object({
    courseId: z.string().uuid(),
    lessonId: z.string().uuid().nullish(),
    kind: z.enum(["quiz", "exam", "assignment"]),
    titleAr: z.string().trim().min(2).max(200),
    titleEn: z.string().trim().min(2).max(200),
    instructionsAr: z.string().trim().max(4000).default(""),
    timeLimitSec: z.coerce
      .number()
      .int()
      .min(60)
      .max(6 * 3600)
      .nullish(),
    maxAttempts: z.coerce.number().int().min(1).max(20).nullish(),
    opensAt: z.coerce.date().nullish(),
    closesAt: z.coerce.date().nullish(),
    passBps: z.coerce.number().int().min(0).max(10_000).default(5000),
    showAnswers: z.enum(["never", "after_submit", "after_close"]).default("after_submit"),
    maxScore: z.coerce.number().int().min(1).max(1000).nullish(),
    published: z.boolean().default(false),
  })
  .superRefine((a, ctx) => {
    if (a.kind === "exam" && !a.timeLimitSec)
      ctx.addIssue({ code: "custom", path: ["timeLimitSec"], message: "exams need a time limit" });
    if (a.kind === "assignment" && !a.maxScore)
      ctx.addIssue({ code: "custom", path: ["maxScore"], message: "required" });
    if (a.opensAt && a.closesAt && a.closesAt <= a.opensAt)
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "after opensAt" });
  });
export type AssessmentInput = z.infer<typeof assessmentInput>;

export const responsesInput = z.record(z.string().uuid(), z.unknown());

export const submissionInput = z
  .object({ fileId: z.string().uuid().nullish(), text: z.string().trim().max(20_000).nullish() })
  .refine((s) => s.fileId || s.text, "file or text");

export const gradeInput = z.object({
  score: z.coerce.number().int().min(0),
  feedback: z.string().trim().max(4000).default(""),
});

export type WindowState = "not_open" | "closed" | "open";
