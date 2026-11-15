import { and, desc, eq, gte, sql } from "drizzle-orm";
import { ledgerEntries, loyaltyEvents, studentProfiles, universities, users } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type LoyaltyEventRow = typeof loyaltyEvents.$inferSelect;
export type NewLoyaltyEvent = typeof loyaltyEvents.$inferInsert;
export type LeaderboardRow = Awaited<ReturnType<typeof loyaltyRepository.leaderboard>>[number];

/** Lifetime points: everything earned (positive, not admin adjustments). */
const lifetimeSum = sql<number>`coalesce(sum(${loyaltyEvents.points}) filter (where ${loyaltyEvents.points} > 0 and ${loyaltyEvents.reason} <> 'admin_adjustment'), 0)::int`;

/** Loyalty points data access (loyalty_events, plus the credit row in ledger_entries). */
export const loyaltyRepository = {
  async totals(db: Executor, userId: string) {
    const [row] = await db
      .select({ balance: sql<number>`coalesce(sum(${loyaltyEvents.points}), 0)::int`, lifetime: lifetimeSum })
      .from(loyaltyEvents)
      .where(eq(loyaltyEvents.userId, userId));
    return { balance: row?.balance ?? 0, lifetime: row?.lifetime ?? 0 };
  },

  /** Inserts once per (user, reason, ref); returns null when it already exists. */
  async insertOnce(db: Executor, event: NewLoyaltyEvent) {
    const [row] = await db
      .insert(loyaltyEvents)
      .values(event)
      .onConflictDoNothing()
      .returning({ id: loyaltyEvents.id });
    return row ?? null;
  },

  async insert(db: Executor, event: NewLoyaltyEvent) {
    const [row] = await db.insert(loyaltyEvents).values(event).returning({ id: loyaltyEvents.id });
    return row;
  },

  /** The refs (Riyadh dates) of daily-activity rows since `since`. */
  async dailyActivityRefs(db: Executor, userId: string, since: Date) {
    const rows = await db
      .select({ ref: loyaltyEvents.ref })
      .from(loyaltyEvents)
      .where(
        and(
          eq(loyaltyEvents.userId, userId),
          eq(loyaltyEvents.reason, "daily_streak"),
          gte(loyaltyEvents.createdAt, since),
        ),
      );
    return rows.map((r) => r.ref).filter((r): r is string => !!r);
  },

  history(db: Executor, userId: string, limit: number) {
    return db
      .select()
      .from(loyaltyEvents)
      .where(eq(loyaltyEvents.userId, userId))
      .orderBy(desc(loyaltyEvents.id))
      .limit(limit);
  },

  /** Serializes point changes for one user until the transaction ends. */
  async lockUser(tx: Executor, userId: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"loyalty:" + userId}))`);
  },

  async insertCredit(tx: Executor, entry: { userId: string; amountHalalas: number; note: string }) {
    await tx.insert(ledgerEntries).values({
      beneficiaryId: entry.userId,
      kind: "loyalty_credit",
      amount: entry.amountHalalas,
      note: entry.note,
      createdBy: entry.userId,
    });
  },

  async findUserId(db: Executor, by: { userId?: string; email?: string }) {
    const [u] = await db
      .select({ id: users.id })
      .from(users)
      .where(by.userId ? eq(users.id, by.userId) : eq(users.email, by.email!));
    return u?.id ?? null;
  },

  /** Active students with lifetime points, highest first. */
  leaderboard(db: Executor, limit: number) {
    return db
      .select({
        userId: loyaltyEvents.userId,
        name: users.name,
        universityAr: universities.nameAr,
        universityEn: universities.nameEn,
        lifetime: lifetimeSum,
      })
      .from(loyaltyEvents)
      .innerJoin(users, eq(users.id, loyaltyEvents.userId))
      .leftJoin(studentProfiles, eq(studentProfiles.userId, users.id))
      .leftJoin(universities, eq(universities.id, studentProfiles.universityId))
      .where(eq(users.status, "active"))
      .groupBy(loyaltyEvents.userId, users.name, universities.nameAr, universities.nameEn)
      .orderBy(desc(lifetimeSum), users.name)
      .limit(limit);
  },
};
