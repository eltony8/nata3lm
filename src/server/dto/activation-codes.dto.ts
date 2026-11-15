import { z } from "zod";

/** Activation codes (FR-064, FR-065). */

export const batchInput = z.object({
  productId: z.string().uuid(),
  count: z.coerce.number().int().min(1).max(1000),
  expiresAt: z.coerce.date().nullish(),
  note: z.string().trim().max(300).nullish(),
});
export type BatchInput = z.infer<typeof batchInput>;

export const redeemCodeInput = z.string().trim().min(8).max(40);

/** The plain codes are returned once (for the CSV); only hashes are stored. */
export type GeneratedBatchDto = { batchId: string; codes: string[] };
