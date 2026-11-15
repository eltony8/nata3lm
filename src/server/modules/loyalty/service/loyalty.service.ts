import type { Db } from "@/server/db/client";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  adjustPointsInput,
  redeemPointsInput,
  type EarnReason,
  type LeaderboardEntryDto,
  type RedeemResultDto,
  type RewardsDto,
  type StudentPointsDto,
  type Tier,
  type TierProgressDto,
} from "@/server/modules/loyalty/dto/loyalty.dto";
import { loyaltyMapper } from "@/server/modules/loyalty/mapper/loyalty.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { loyaltyRepository } from "@/server/modules/loyalty/repository/loyalty.repository";
import type { Executor } from "@/server/common/executor";
import { getSetting } from "@/server/modules/settings/service/settings.service";
import { notify } from "@/server/modules/notifications/service/notifications.service";

/**
 * Loyalty points (owner request 2026-11-15). Students earn points for learning and buying;
 * points convert to platform credit used at checkout. Append-only ledger (`loyalty_events`);
 * every earning is idempotent per (user, reason, ref).
 */

export type { EarnReason, Tier } from "@/server/modules/loyalty/dto/loyalty.dto";

export class LoyaltyError extends Error {
  constructor(public readonly code: "disabled" | "too_few_points" | "not_enough_points") {
    super(code);
    this.name = "LoyaltyError";
  }
}

export function tierFor(lifetime: number, thresholds: readonly [number, number, number]): TierProgressDto {
  const [silver, gold, platinum] = thresholds;
  if (lifetime >= platinum) return { tier: "platinum", next: null, nextAt: null };
  if (lifetime >= gold) return { tier: "gold", next: "platinum", nextAt: platinum };
  if (lifetime >= silver) return { tier: "silver", next: "gold", nextAt: gold };
  return { tier: "bronze", next: "silver", nextAt: silver };
}

const TIER_NAMES: Record<Tier, [string, string]> = {
  bronze: ["برونزي", "Bronze"],
  silver: ["فضي", "Silver"],
  gold: ["ذهبي", "Gold"],
  platinum: ["بلاتيني", "Platinum"],
};

/** Riyadh calendar date (UTC+3, no DST) `offsetDays` before `now`, as YYYY-MM-DD. */
const riyadhDate = (now: Date, offsetDays = 0) =>
  new Date(now.getTime() + 3 * 3600_000 - offsetDays * 86_400_000).toISOString().slice(0, 10);

/**
 * Awards points for an event, once per (user, reason, ref). `points` overrides the configured
 * amount (used for purchases: SAR × perSar). Returns the points added (0 if already awarded or off).
 * Never throws: loyalty must not break the action that triggered it.
 */
export async function award(
  db: Executor,
  userId: string,
  reason: EarnReason,
  ref: string,
  points?: number,
): Promise<number> {
  try {
    const cfg = await getSetting(db as Db, "loyalty");
    if (!cfg.enabled) return 0;
    const amount =
      points ??
      {
        lesson_completed: cfg.lessonCompleted,
        quiz_passed: cfg.quizPassed,
        purchase: 0,
        referral_signup: cfg.referralSignup,
        profile_completed: cfg.profileCompleted,
        daily_streak: cfg.dailyStreak,
      }[reason];
    if (!amount || amount <= 0) return 0;
    const before = await loyaltyRepository.totals(db, userId);
    const inserted = await loyaltyRepository.insertOnce(db, { userId, points: amount, reason, ref });
    if (!inserted) return 0;
    // Tier up → in-app notification.
    const was = tierFor(before.lifetime, cfg.tiers).tier;
    const now = tierFor(before.lifetime + amount, cfg.tiers).tier;
    if (was !== now)
      await notify(db as Db, [userId], {
        kind: "broadcast",
        titleAr: `مبروك! وصلت للمستوى ${TIER_NAMES[now][0]} 🎉`,
        titleEn: `Congrats! You reached ${TIER_NAMES[now][1]} 🎉`,
        link: "/app/rewards",
      });
    return amount;
  } catch (error) {
    console.error("[loyalty] award failed", error);
    return 0;
  }
}

/** Points for 1 activity day (Riyadh date), at most once a day. */
export const awardDailyActivity = (db: Executor, userId: string, now = new Date()) =>
  award(db, userId, "daily_streak", riyadhDate(now));

/** Consecutive active days ending today or yesterday (Riyadh dates), from daily_streak rows. */
async function streak(db: Executor, userId: string, now = new Date()) {
  const days = new Set(
    await loyaltyRepository.dailyActivityRefs(db, userId, new Date(now.getTime() - 400 * 86_400_000)),
  );
  const start = days.has(riyadhDate(now, 0)) ? 0 : days.has(riyadhDate(now, 1)) ? 1 : -1;
  if (start < 0) return 0;
  let n = 0;
  while (days.has(riyadhDate(now, start + n))) n++;
  return n;
}

/** The student's rewards page: balance, tier, progress, credit value, recent history. */
export async function getMyRewards(db: Db, actor: Actor | null, now = new Date()): Promise<RewardsDto> {
  if (!actor) throw new ForbiddenError("self");
  const cfg = await getSetting(db, "loyalty");
  const [{ balance, lifetime }, history, days] = await Promise.all([
    loyaltyRepository.totals(db, actor.id),
    loyaltyRepository.history(db, actor.id, 50),
    streak(db, actor.id, now),
  ]);
  return {
    enabled: cfg.enabled,
    balance,
    lifetime,
    ...tierFor(lifetime, cfg.tiers),
    tiers: cfg.tiers,
    streak: days,
    pointsPerSar: cfg.pointsPerSar,
    minRedeem: cfg.minRedeem,
    creditValueHalalas: Math.floor((balance * 100) / cfg.pointsPerSar),
    rules: {
      lessonCompleted: cfg.lessonCompleted,
      quizPassed: cfg.quizPassed,
      perSar: cfg.perSar,
      referralSignup: cfg.referralSignup,
      profileCompleted: cfg.profileCompleted,
      dailyStreak: cfg.dailyStreak,
    },
    history: history.map(loyaltyMapper.toEvent),
  };
}

/**
 * Converts points to platform credit (used automatically at checkout). Whole SAR only:
 * points are rounded down to a multiple of pointsPerSar. Serialized per user.
 */
export async function redeemPoints(db: Db, actor: Actor | null, rawPoints: unknown): Promise<RedeemResultDto> {
  if (!actor) throw new ForbiddenError("self");
  const requested = redeemPointsInput.parse(rawPoints);
  const cfg = await getSetting(db, "loyalty");
  if (!cfg.enabled) throw new LoyaltyError("disabled");
  return db.transaction(async (tx) => {
    await loyaltyRepository.lockUser(tx, actor.id);
    const { balance } = await loyaltyRepository.totals(tx, actor.id);
    const sar = Math.floor(requested / cfg.pointsPerSar);
    const points = sar * cfg.pointsPerSar;
    if (points < cfg.minRedeem || sar < 1) throw new LoyaltyError("too_few_points");
    if (points > balance) throw new LoyaltyError("not_enough_points");
    const ev = await loyaltyRepository.insert(tx, {
      userId: actor.id,
      points: -points,
      reason: "redeemed",
      note: `${sar} SAR credit`,
    });
    await loyaltyRepository.insertCredit(tx, {
      userId: actor.id,
      amountHalalas: sar * 100,
      note: `loyalty redeem #${ev.id}`,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "loyalty.redeem",
      entity: "loyalty_events",
      entityId: String(ev.id),
      after: { points, creditHalalas: sar * 100 },
    });
    return { points, creditHalalas: sar * 100, balance: balance - points };
  });
}

/** Admin adds or removes points with a reason (audited). */
export async function adjustPoints(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "commerce.manage");
  const data = adjustPointsInput.parse(input);
  return db.transaction(async (tx) => {
    const userId = await loyaltyRepository.findUserId(tx, data);
    if (!userId) throw new ForbiddenError("self");
    const ev = await loyaltyRepository.insert(tx, {
      userId,
      points: data.points,
      reason: "admin_adjustment",
      note: data.note,
      createdBy: actor.id,
    });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "loyalty.adjust",
      entity: "users",
      entityId: userId,
      after: { points: data.points, note: data.note, eventId: ev.id },
    });
    return { balance: (await loyaltyRepository.totals(tx, userId)).balance };
  });
}

/** Top students by lifetime points (first name + university only: no emails, PDPL). */
export async function leaderboard(db: Db, limit = 20): Promise<LeaderboardEntryDto[]> {
  const rows = await loyaltyRepository.leaderboard(db, Math.min(Math.max(limit, 1), 100));
  return rows.filter((r) => r.lifetime > 0).map(loyaltyMapper.toLeaderboardEntry);
}

/** Admin view: one student's balance and full history. */
export async function getStudentPoints(db: Db, actor: Actor | null, userId: string): Promise<StudentPointsDto> {
  assertCan(actor, "commerce.manage");
  const cfg = await getSetting(db, "loyalty");
  const [t, history] = await Promise.all([
    loyaltyRepository.totals(db, userId),
    loyaltyRepository.history(db, userId, 200),
  ]);
  return { ...t, ...tierFor(t.lifetime, cfg.tiers), history: history.map(loyaltyMapper.toEvent) };
}
