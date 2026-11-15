import { and, eq, inArray } from "drizzle-orm";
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
} from "@/server/entities";
import type { Executor } from "./types";

export type UserRow = typeof users.$inferSelect;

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
};
