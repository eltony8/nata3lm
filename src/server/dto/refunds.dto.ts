import { z } from "zod";

/** Refunds (FR-071, RULE-011). */

export const refundReasonInput = z.string().trim().min(5).max(1000);

export const decisionInput = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().min(3).max(1000),
  payoutReference: z.string().trim().max(200).nullish(),
});
export type RefundDecisionInput = z.infer<typeof decisionInput>;

export type RefundEligibility =
  | { eligible: true; consumptionBps: number; daysLeft: number; refundable: number }
  | {
      eligible: false;
      reason: "not_paid" | "window_passed" | "consumed_too_much" | "already_requested";
      consumptionBps: number;
    };
