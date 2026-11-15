import { z } from "zod";
import type { productTypes } from "@/server/db/schema";

/** Products (FR-060): what students buy. */

const halalas = z.coerce.number().int().min(0).max(100_000_00);

export const productInputSchema = z
  .object({
    type: z.enum(["term", "lifetime", "lesson", "bundle"]),
    titleAr: z.string().trim().min(2).max(160),
    titleEn: z.string().trim().min(2).max(160),
    priceHalalas: halalas,
    oldPriceHalalas: halalas.nullish(),
    installmentsAllowed: z.boolean().default(false),
    active: z.boolean().default(true),
    courseIds: z.array(z.string().uuid()).min(1).max(20),
    lessonId: z.string().uuid().nullish(),
    /** Up to 3 fixed installment dates (RULE-005), ISO strings. */
    installmentDates: z.array(z.coerce.date()).max(3).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.type === "bundle" && p.courseIds.length < 2)
      ctx.addIssue({ code: "custom", path: ["courseIds"], message: "a bundle needs 2+ courses" });
    if (p.type !== "bundle" && p.courseIds.length !== 1)
      ctx.addIssue({ code: "custom", path: ["courseIds"], message: "exactly one course" });
    if (p.type === "lesson" && !p.lessonId) ctx.addIssue({ code: "custom", path: ["lessonId"], message: "required" });
    if (p.type !== "lesson" && p.lessonId)
      ctx.addIssue({ code: "custom", path: ["lessonId"], message: "only for lesson products" });
    if (p.installmentsAllowed && p.installmentDates.length < 2)
      ctx.addIssue({ code: "custom", path: ["installmentDates"], message: "2 or 3 dates" });
    if (!p.installmentsAllowed && p.installmentDates.length)
      ctx.addIssue({ code: "custom", path: ["installmentDates"], message: "installments are off" });
    if (p.installmentsAllowed && p.type !== "term" && p.type !== "bundle")
      ctx.addIssue({ code: "custom", path: ["installmentsAllowed"], message: "term or bundle only" });
    if (p.oldPriceHalalas != null && p.oldPriceHalalas <= p.priceHalalas)
      ctx.addIssue({ code: "custom", path: ["oldPriceHalalas"], message: "must be above the price" });
  });
export type ProductInput = z.infer<typeof productInputSchema>;

export type ProductDto = {
  id: string;
  type: (typeof productTypes)[number];
  titleAr: string;
  titleEn: string;
  priceHalalas: number;
  oldPriceHalalas: number | null;
  installmentsAllowed: boolean;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ProductItemDto = { id: string; productId: string; courseId: string; lessonId: string | null };

/** A product with what it grants and its installment dates. */
export type ProductWithItemsDto = ProductDto & { items: ProductItemDto[]; installmentDates: Date[] };
