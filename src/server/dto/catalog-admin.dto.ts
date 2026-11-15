import { z } from "zod";

/** Universities, branches and high-school tracks (admin): validated inputs. */

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "kebab-case latin")
  .min(2)
  .max(80);

const names = { nameAr: z.string().trim().min(2).max(120), nameEn: z.string().trim().min(2).max(120) };
export const universityInput = z.object({ slug: slugSchema, ...names, active: z.boolean().default(true) });
export const branchInput = z.object({
  universityId: z.string().uuid(),
  slug: slugSchema,
  ...names,
  active: z.boolean().default(true),
});
export const trackInput = universityInput;

export type UniversityInput = z.infer<typeof universityInput>;
export type BranchInput = z.infer<typeof branchInput>;
export type TrackInput = z.infer<typeof trackInput>;
