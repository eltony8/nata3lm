import { z } from "zod";

/** Student profile (university or high-school track) and the public reference data. */

const uuid = z.string().uuid();

export const profileInputSchema = z.discriminatedUnion("stage", [
  z.object({
    stage: z.literal("university"),
    universityId: uuid,
    branchId: uuid,
    major: z.string().trim().min(2).max(80),
    level: z.coerce.number().int().min(1).max(8),
  }),
  z.object({
    stage: z.literal("high_school"),
    trackId: uuid,
    grade: z.coerce.number().int().min(10).max(12),
  }),
]);
export type ProfileInput = z.infer<typeof profileInputSchema>;

type Named = { id: string; slug: string; nameAr: string; nameEn: string };

export type ReferenceDataDto = {
  universities: (Named & { branches: Named[] })[];
  tracks: Named[];
};

/** What is stored for a profile (one shape for both stages; the other stage's fields are null). */
export type ProfileFieldsDto = {
  stage: "university" | "high_school";
  universityId: string | null;
  branchId: string | null;
  major: string | null;
  level: number | null;
  trackId: string | null;
  grade: number | null;
};
