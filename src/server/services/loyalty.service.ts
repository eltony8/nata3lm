import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, ledgerEntries, loyaltyEvents, studentProfiles, universities, users } from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { getSetting } from "./settings.service";
import { notify } from "./notifications.service";

/**
 * Loyalty points (owner request 2026-11-15). Students earn points for learning and buying;
 * points convert to platform credit used at checkout. Append-only ledger (`loyalty_events`);
 * every earning is idempotent per (user, reason, ref).
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export class LoyaltyError extends Error {
  constructor(public readonly code: "disabled" | "too_few_points" | "not_enough_points") {
    super(code);
    this.name = "LoyaltyError";
  }
}

export type Tier = "bronze" | "silver" | "gold" | "platinum";

export function tierFor(
  lifetime: number,
  thresholds: readonly [number, number, number],
): {
  tier: Tier;
  next: Tier | null;
  nextAt: number | null;
} {
  const [silver, gold, platinum] = thresholds;
  if (lifetime >= platinum) return { tier: "platinum", next: null, nextAt: null };
  if (lifetime >= gold) return { tier: "gold", next: "platinum", nextAt: platinum };
  if (lifetime >= silver) return { tier: "silver", next: "gold", nextAt: gold };
  return { tier: "bronze", next: "silver", nextAt: silver };
}

async function totals(db: DbOrTx, userId: string) {
  const [row] = await db
    .select({
      balance: sql<number>`coalesce(sum(${loyaltyEvents.points}), 0)::int`,
      lifetime: sql<number>`coalesce(sum(${loyaltyEvents.points}) filter (where ${loyaltyEvents.points} > 0 and ${loyaltyEvents.reason} <> 'admin_adjustment'), 0)::int`,
    })
    .from(loyaltyEvents)
    .where(eq(loyaltyEvents.userId, userId));
  return { balance: row?.balance ?? 0, lifetime: row?.lifetime ?? 0 };
}

const TIER_NAMES: Record<Tier, [string, string]> = {
  bronze: ["برونزي", "Bronze"],
  silver: ["فضي", "Silver"],
  gold: ["ذهبي", "Gold"],
  platinum: ["بلاتيني", "Platinum"],
};

export type EarnReason =
  "lesson_completed" | "quiz_passed" | "purchase" | "referral_signup" | "profile_completed" | "daily_streak";

/**
 * Awards points for an event, once per (user, reason, ref). `points` overrides the configured
 * amount (used for purchases: SAR × perSar). Returns the points added (0 if already awarded or off).
 * Never throws: loyalty must not break the action that triggered it.
 */
export async function award(
  db: DbOrTx,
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
    const before = await totals(db, userId);
    const inserted = await db
      .insert(loyaltyEvents)
      .values({ userId, points: amount, reason, ref })
      .onConflictDoNothing()
      .returning({ id: loyaltyEvents.id });
    if (!inserted.length) return 0;
    // Tier up → in-app notification.
    const was = tierFor(before.lifetime, cfg.tiers).tier;
    const now = tierFor(before.lifetime + amount, cfg.tiers).tier;
    if (was !== now)
      await notify(db, [userId], {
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
export const awardDailyActivity = (db: DbOrTx, userId: string, now = new Date()) =>
  award(db, userId, "daily_streak", new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10));

/** Consecutive active days ending today or yesterday (Riyadh dates), from daily_streak rows. */
async function streak(db: DbOrTx, userId: string, now = new Date()) {
  const rows = await db
    .select({ ref: loyaltyEvents.ref })
    .from(loyaltyEvents)
    .where(
      and(
        eq(loyaltyEvents.userId, userId),
        eq(loyaltyEvents.reason, "daily_streak"),
        gte(loyaltyEvents.createdAt, new Date(now.getTime() - 400 * 86_400_000)),
      ),
    );
  const days = new Set(rows.map((r) => r.ref));
  const day = (offset: number) =>
    new Date(now.getTime() + 3 * 3600_000 - offset * 86_400_000).toISOString().slice(0, 10);
  const start = days.has(day(0)) ? 0 : days.has(day(1)) ? 1 : -1;
  if (start < 0) return 0;
  let n = 0;
  while (days.has(day(start + n))) n++;
  return n;
}

/** The student's rewards page: balance, tier, progress, credit value, recent history. */
export async function getMyRewards(db: Db, actor: Actor | null, now = new Date()) {
  if (!actor) throw new ForbiddenError("self");
  const cfg = await getSetting(db, "loyalty");
  const { balance, lifetime } = await totals(db, actor.id);
  const history = await db
    .select()
    .from(loyaltyEvents)
    .where(eq(loyaltyEvents.userId, actor.id))
    .orderBy(desc(loyaltyEvents.id))
    .limit(50);
  return {
    enabled: cfg.enabled,
    balance,
    lifetime,
    ...tierFor(lifetime, cfg.tiers),
    tiers: cfg.tiers,
    streak: await streak(db, actor.id, now),
    pointsPerSar: cfg.pointsPerSar,
    minRedeem: cfg.minRedeem,
    /** How many halalas the current balance is worth. */
    creditValueHalalas: Math.floor((balance * 100) / cfg.pointsPerSar),
    rules: {
      lessonCompleted: cfg.lessonCompleted,
      quizPassed: cfg.quizPassed,
      perSar: cfg.perSar,
      referralSignup: cfg.referralSignup,
      profileCompleted: cfg.profileCompleted,
      dailyStreak: cfg.dailyStreak,
    },
    history,
  };
}

const redeemInput = z.coerce.number().int().positive();

/**
 * Converts points to platform credit (used automatically at checkout). Whole SAR only:
 * points are rounded down to a multiple of pointsPerSar. Serialized per user.
 */
export async function redeemPoints(db: Db, actor: Actor | null, rawPoints: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const requested = redeemInput.parse(rawPoints);
  const cfg = await getSetting(db, "loyalty");
  if (!cfg.enabled) throw new LoyaltyError("disabled");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"loyalty:" + actor.id}))`);
    const { balance } = await totals(tx, actor.id);
    const sar = Math.floor(requested / cfg.pointsPerSar);
    const points = sar * cfg.pointsPerSar;
    if (points < cfg.minRedeem || sar < 1) throw new LoyaltyError("too_few_points");
    if (points > balance) throw new LoyaltyError("not_enough_points");
    const [ev] = await tx
      .insert(loyaltyEvents)
      .values({ userId: actor.id, points: -points, reason: "redeemed", note: `${sar} SAR credit` })
      .returning({ id: loyaltyEvents.id });
    await tx.insert(ledgerEntries).values({
      beneficiaryId: actor.id,
      kind: "loyalty_credit",
      amount: sar * 100,
      note: `loyalty redeem #${ev.id}`,
      createdBy: actor.id,
    });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "loyalty.redeem",
      entity: "loyalty_events",
      entityId: String(ev.id),
      after: { points, creditHalalas: sar * 100 },
    });
    return { points, creditHalalas: sar * 100, balance: balance - points };
  });
}

const adjustInput = z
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

/** Admin adds or removes points with a reason (audited). */
export async function adjustPoints(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "commerce.manage");
  const data = adjustInput.parse(input);
  return db.transaction(async (tx) => {
    const [u] = await tx
      .select({ id: users.id })
      .from(users)
      .where(data.userId ? eq(users.id, data.userId) : eq(users.email, data.email!));
    if (!u) throw new ForbiddenError("self");
    data.userId = u.id;
    const [ev] = await tx
      .insert(loyaltyEvents)
      .values({
        userId: data.userId,
        points: data.points,
        reason: "admin_adjustment",
        note: data.note,
        createdBy: actor.id,
      })
      .returning({ id: loyaltyEvents.id });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "loyalty.adjust",
      entity: "users",
      entityId: u.id,
      after: { points: data.points, note: data.note, eventId: ev.id },
    });
    return { balance: (await totals(tx, u.id)).balance };
  });
}

/** Top students by lifetime points (first name + university only: no emails, PDPL). */
export async function leaderboard(db: Db, limit = 20) {
  const rows = await db
    .select({
      userId: loyaltyEvents.userId,
      name: users.name,
      universityAr: universities.nameAr,
      universityEn: universities.nameEn,
      lifetime: sql<number>`coalesce(sum(${loyaltyEvents.points}) filter (where ${loyaltyEvents.points} > 0 and ${loyaltyEvents.reason} <> 'admin_adjustment'), 0)::int`,
    })
    .from(loyaltyEvents)
    .innerJoin(users, eq(users.id, loyaltyEvents.userId))
    .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .leftJoin(universities, eq(universities.id, studentProfiles.universityId))
    .where(eq(users.status, "active"))
    .groupBy(loyaltyEvents.userId, users.name, universities.nameAr, universities.nameEn)
    .orderBy(desc(sql`3`))
    .limit(Math.min(Math.max(limit, 1), 100));
  return rows
    .filter((r) => r.lifetime > 0)
    .map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      firstName: r.name.split(" ")[0] ?? r.name,
      universityAr: r.universityAr,
      universityEn: r.universityEn,
      points: r.lifetime,
    }));
}

/** Admin view: one student's balance and full history. */
export async function getStudentPoints(db: Db, actor: Actor | null, userId: string) {
  assertCan(actor, "commerce.manage");
  const cfg = await getSetting(db, "loyalty");
  const t = await totals(db, userId);
  const history = await db
    .select()
    .from(loyaltyEvents)
    .where(eq(loyaltyEvents.userId, userId))
    .orderBy(desc(loyaltyEvents.id))
    .limit(200);
  return { ...t, ...tierFor(t.lifetime, cfg.tiers), history };
}
