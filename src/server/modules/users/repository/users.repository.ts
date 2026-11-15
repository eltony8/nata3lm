import { and, count, desc, eq, gt, ilike, inArray, or, sql } from "drizzle-orm";
import {
  accounts,
  attributions,
  emailOutbox,
  enrollments,
  favorites,
  lessonProgress,
  notificationPrefs,
  notifications,
  pushSubscriptions,
  referralCodes,
  sessions,
  studentProfiles,
  userRoles,
  users,
  verifications,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type UserRow = typeof users.$inferSelect;
export type UserSummaryRow = Awaited<ReturnType<typeof usersRepository.page>>[0][number];
type Role = (typeof userRoles.$inferSelect)["role"];

const search = (q?: string) => (q ? or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`)) : undefined);

/** Users and the rows that belong to a person (roles, sessions, personal data). */
export const usersRepository = {
  async findById(db: Executor, id: string) {
    const [row] = await db.select().from(users).where(eq(users.id, id));
    return row ?? null;
  },

  async findByEmail(db: Executor, email: string) {
    const [row] = await db.select().from(users).where(eq(users.email, email));
    return row ?? null;
  },

  async roles(db: Executor, userId: string) {
    const rows = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
    return rows.map((r) => r.role);
  },

  /** Deletes every personal row of a user (account deletion, RULE-019). Accounting rows stay. */
  async erasePersonalData(tx: Executor, user: { id: string; email: string }) {
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.delete(accounts).where(eq(accounts.userId, user.id));
    await tx.delete(verifications).where(inArray(verifications.identifier, [user.email, user.email.toLowerCase()]));
    await tx.delete(studentProfiles).where(eq(studentProfiles.userId, user.id));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
    await tx.delete(notificationPrefs).where(eq(notificationPrefs.userId, user.id));
    await tx.delete(notifications).where(eq(notifications.userId, user.id));
    await tx.delete(favorites).where(eq(favorites.userId, user.id));
    await tx.delete(lessonProgress).where(eq(lessonProgress.userId, user.id));
    await tx.delete(attributions).where(eq(attributions.userId, user.id));
    await tx.delete(referralCodes).where(eq(referralCodes.userId, user.id));
    await tx.delete(emailOutbox).where(eq(emailOutbox.to, user.email));
    await tx.delete(userRoles).where(eq(userRoles.userId, user.id));
  },

  async revokeOpenEnrollments(tx: Executor, userId: string, reason: string) {
    await tx
      .update(enrollments)
      .set({ status: "revoked", lockReason: reason })
      .where(and(eq(enrollments.userId, userId), inArray(enrollments.status, ["active", "locked"])));
  },

  async update(tx: Executor, id: string, data: Partial<typeof users.$inferInsert>) {
    await tx.update(users).set(data).where(eq(users.id, id));
  },

  /** One page of users (newest first) and the total matching `q` (email or name). */
  page(db: Executor, q: string | undefined, limit: number, offset: number) {
    return Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          status: users.status,
          emailVerified: users.emailVerified,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(search(q))
        .orderBy(desc(users.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: count() })
        .from(users)
        .where(search(q))
        .then((r) => r[0]?.total ?? 0),
    ]);
  },

  rolesOf(db: Executor, userIds: string[]) {
    return userIds.length
      ? db
          .select({ userId: userRoles.userId, role: userRoles.role })
          .from(userRoles)
          .where(inArray(userRoles.userId, userIds))
      : Promise.resolve([]);
  },

  async insertRoles(db: Executor, userId: string, list: Role[], grantedBy: string) {
    if (!list.length) return;
    await db
      .insert(userRoles)
      .values(list.map((role) => ({ userId, role, grantedBy })))
      .onConflictDoNothing();
  },

  async deleteRole(db: Executor, userId: string, role: Role) {
    await db.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
  },

  async findStatus(db: Executor, userId: string) {
    const [row] = await db.select({ status: users.status }).from(users).where(eq(users.id, userId));
    return row ?? null;
  },

  /* ───── Sessions (= devices) ───── */

  async countActiveSessions(db: Executor, userId: string, now: Date) {
    const [row] = await db
      .select({ n: count() })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)));
    return row?.n ?? 0;
  },

  activeSessionCounts(db: Executor, userIds: string[]) {
    return userIds.length
      ? db
          .select({ userId: sessions.userId, n: count() })
          .from(sessions)
          .where(and(inArray(sessions.userId, userIds), gt(sessions.expiresAt, sql`now()`)))
          .groupBy(sessions.userId)
      : Promise.resolve([]);
  },

  activeSessions(db: Executor, userId: string, now: Date) {
    return db
      .select({
        id: sessions.id,
        userAgent: sessions.userAgent,
        ipAddress: sessions.ipAddress,
        createdAt: sessions.createdAt,
        lastSeenAt: sessions.updatedAt,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.updatedAt));
  },

  async sessionOwner(db: Executor, sessionId: string) {
    const [row] = await db.select({ userId: sessions.userId }).from(sessions).where(eq(sessions.id, sessionId));
    return row?.userId ?? null;
  },

  async deleteSession(db: Executor, sessionId: string) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  },

  /** Signs a user out everywhere; returns how many sessions were removed. */
  async deleteSessionsOf(db: Executor, userId: string) {
    const removed = await db.delete(sessions).where(eq(sessions.userId, userId)).returning({ id: sessions.id });
    return removed.length;
  },
};
