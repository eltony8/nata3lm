import { z } from "zod";

/** Reports and dashboards: filters and chart data. */

export const periodInput = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    groupBy: z.enum(["day", "month"]).default("day"),
  })
  .default({ groupBy: "day" });

export const auditInput = z.object({
  actorId: z.string().max(100).optional(),
  entity: z.string().max(60).optional(),
  entityId: z.string().max(200).optional(),
  action: z.string().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type DashboardCharts = {
  byUniversity: { nameAr: string; nameEn: string; n: number }[];
  byMonth: { month: string; n: number }[];
};

export type MissedQuestionDto = {
  questionId: string;
  assessmentId: string;
  promptEn: string;
  seen: number;
  wrong: number;
  wrongBps: number;
};
