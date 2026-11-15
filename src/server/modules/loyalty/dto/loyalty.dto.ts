import { z } from "zod";

/** Loyalty points: inputs (validated) and what the service returns to controllers. */

export type Tier = "bronze" | "silver" | "gold" | "platinum";

export type EarnReason =
  "lesson_completed" | "quiz_passed" | "purchase" | "referral_signup" | "profile_completed" | "daily_streak";

/* ───── Inputs ───── */

export const redeemPointsInput = z.coerce.number().int().positive();

export const adjustPointsInput = z
  .object({
    userId: z.string().min(1).max(100).optional(),
    email: z.string().trim().toLowerCase().email().max(320).optional(),
    points: z.coerce
      .number()
      .int()
      .min(-1_000_000)
      .max(1_000_000)
      .refine((n) => n !== 0),
    note: z.string().trim().min(3).max(300),
  })
  .refine((d) => d.userId || d.email, "userId or email");
export type AdjustPointsInput = z.infer<typeof adjustPointsInput>;

/* ───── Outputs ───── */

export type TierProgressDto = { tier: Tier; next: Tier | null; nextAt: number | null };

export type LoyaltyEventDto = {
  id: number;
  points: number;
  reason: string;
  ref: string | null;
  note: string | null;
  createdAt: Date;
};

export type RewardsDto = TierProgressDto & {
  enabled: boolean;
  balance: number;
  lifetime: number;
  tiers: readonly [number, number, number];
  streak: number;
  pointsPerSar: number;
  minRedeem: number;
  /** How many halalas the current balance is worth. */
  creditValueHalalas: number;
  rules: {
    lessonCompleted: number;
    quizPassed: number;
    perSar: number;
    referralSignup: number;
    profileCompleted: number;
    dailyStreak: number;
  };
  history: LoyaltyEventDto[];
};

export type RedeemResultDto = { points: number; creditHalalas: number; balance: number };

export type LeaderboardEntryDto = {
  rank: number;
  userId: string;
  firstName: string;
  universityAr: string | null;
  universityEn: string | null;
  points: number;
};

export type StudentPointsDto = TierProgressDto & { balance: number; lifetime: number; history: LoyaltyEventDto[] };
