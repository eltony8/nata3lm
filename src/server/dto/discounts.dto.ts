import { z } from "zod";

/** Coupons (FR-068), referral codes (FR-069) and marketer codes (FR-070): validated inputs. */

const codeSchema = z
  .string()
  .trim()
  .min(3)
  .max(30)
  .regex(/^[A-Za-z0-9_-]+$/);

export const couponInput = z
  .object({
    code: codeSchema,
    kind: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int().positive(),
    startsAt: z.coerce.date().nullish(),
    endsAt: z.coerce.date().nullish(),
    maxUses: z.coerce.number().int().positive().nullish(),
    perUserLimit: z.coerce.number().int().min(1).max(100).default(1),
    productIds: z.array(z.string().uuid()).max(100).default([]),
    active: z.boolean().default(true),
  })
  .refine((c) => c.kind !== "percent" || c.value <= 10_000, { path: ["value"], message: "max 100%" });
export type CouponInput = z.infer<typeof couponInput>;

export const marketerInput = z.object({
  userId: z.string().min(1).max(100),
  code: codeSchema,
  commissionBps: z.coerce.number().int().min(0).max(5000),
  studentDiscountBps: z.coerce.number().int().min(0).max(5000).default(0),
  active: z.boolean().default(true),
});
export type MarketerInput = z.infer<typeof marketerInput>;

/** Codes are compared upper-case without spaces. */
export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");
