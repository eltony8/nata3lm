import { z } from "zod";
import { slugSchema } from "@/server/modules/catalog/dto/catalog-admin.dto";

/** Course management (teacher/admin): inputs. */

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text = (min: number, maxLen: number) => z.string().trim().min(min).max(maxLen);

export const courseInputSchema = z
  .object({
    slug: slugSchema,
    kind: z.enum(["university_subject", "track_course", "general"]),
    universityId: z.string().uuid().nullish(),
    branchIds: z.array(z.string().uuid()).max(50).default([]),
    trackId: z.string().uuid().nullish(),
    titleAr: text(2, 140),
    titleEn: text(2, 140),
    summaryAr: text(0, 2000).default(""),
    summaryEn: text(0, 2000).default(""),
    code: text(1, 30).nullish(),
    color: hexColor.default("#4338CA"),
    termLabel: text(1, 60).nullish(),
    termEndsAt: z.coerce.date().nullish(),
    groupLink: z
      .string()
      .trim()
      .url()
      .refine((u) => /^https:\/\/(chat\.whatsapp\.com|t\.me)\//.test(u), "WhatsApp or Telegram invite link")
      .nullish(),
  })
  .superRefine((c, ctx) => {
    if (c.kind === "university_subject" && !c.universityId)
      ctx.addIssue({ code: "custom", path: ["universityId"], message: "required" });
    if (c.kind !== "university_subject" && (c.universityId || c.branchIds.length))
      ctx.addIssue({ code: "custom", path: ["universityId"], message: "only for university subjects" });
    if (c.kind === "track_course" && !c.trackId)
      ctx.addIssue({ code: "custom", path: ["trackId"], message: "required" });
    if (c.kind !== "track_course" && c.trackId)
      ctx.addIssue({ code: "custom", path: ["trackId"], message: "only for track courses" });
  });
export type CourseInput = z.input<typeof courseInputSchema>;
export type CourseData = z.infer<typeof courseInputSchema>;

export const unitInput = z.object({ titleAr: text(1, 140), titleEn: text(1, 140) });

export const lessonInput = z.object({
  slug: slugSchema,
  titleAr: text(1, 160),
  titleEn: text(1, 160),
  isFreePreview: z.boolean().default(false),
  estimatedMinutes: z.coerce.number().int().min(1).max(600).default(10),
});

export const staffInput = z.object({
  userId: z.string().min(1).max(100),
  role: z.enum(["teacher", "assistant"]),
  revenueShareBps: z.coerce.number().int().min(0).max(10_000).default(0),
});

export const orderedIdsInput = z.array(z.string().uuid()).max(500);

export const lessonLayoutInput = z
  .array(z.object({ unitId: z.string().uuid(), lessonIds: z.array(z.string().uuid()).max(500) }))
  .max(500);

export const submitNoteInput = z.string().trim().max(1000).optional();
export const reviewNoteInput = z.string().trim().max(2000).optional();

export const courseStatusFilter = z.enum(["draft", "in_review", "published", "archived"]).optional();
