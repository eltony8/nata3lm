import { z } from "zod";

export const bankInput = z.object({
  titleAr: z.string().trim().min(2).max(200),
  titleEn: z.string().trim().max(200).default(""),
  descriptionAr: z.string().trim().max(1000).default(""),
  courseIds: z.array(z.string().uuid()).max(100).default([]),
});
export type BankInput = z.infer<typeof bankInput>;

export const bankCourseLinkDto = z.object({
  courseId: z.string().uuid(),
  titleAr: z.string(),
  titleEn: z.string(),
  universityNameAr: z.string().nullable(),
  universityNameEn: z.string().nullable(),
});
export type BankCourseLinkDto = z.infer<typeof bankCourseLinkDto>;

export const bankItemIdsInput = z.object({
  itemIds: z.array(z.string().uuid()).min(1).max(200),
});
