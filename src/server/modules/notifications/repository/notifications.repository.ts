import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import {
  courses,
  notificationPrefs,
  notifications,
  pushSubscriptions,
  studentProfiles,
  users,
} from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

export type NotificationRow = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type DeliveryState = NotificationRow["emailState"];
export type PreferenceRow = typeof notificationPrefs.$inferSelect;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type PendingDeliveryRow = { n: NotificationRow; user: typeof users.$inferSelect };

/** Notifications, per-kind preferences and push subscriptions. */
export const notificationsRepository = {
  /** Chunked so a broadcast to thousands stays under the parameter limit. */
  async insertMany(db: Executor, rows: NewNotification[]) {
    for (let i = 0; i < rows.length; i += 500) await db.insert(notifications).values(rows.slice(i, i + 500));
  },

  page(db: Executor, userId: string, opts: { before?: number; unreadOnly?: boolean; limit: number }) {
    return db
      .select({
        id: notifications.id,
        kind: notifications.kind,
        titleAr: notifications.titleAr,
        titleEn: notifications.titleEn,
        bodyAr: notifications.bodyAr,
        bodyEn: notifications.bodyEn,
        link: notifications.link,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          opts.before ? lt(notifications.id, opts.before) : undefined,
          opts.unreadOnly ? isNull(notifications.readAt) : undefined,
        ),
      )
      .orderBy(desc(notifications.id))
      .limit(opts.limit);
  },

  async unreadCount(db: Executor, userId: string) {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return row?.n ?? 0;
  },

  /** Marks the user's unread rows read (only `ids` when given); returns how many changed. */
  async markRead(db: Executor, userId: string, ids?: number[]) {
    const res = await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
          ids ? inArray(notifications.id, ids.length ? ids : [-1]) : undefined,
        ),
      )
      .returning({ id: notifications.id });
    return res.length;
  },

  /* ───── Preferences ───── */

  preferencesOf(db: Executor, userIds: string[]) {
    return userIds.length
      ? db.select().from(notificationPrefs).where(inArray(notificationPrefs.userId, userIds))
      : Promise.resolve([] as PreferenceRow[]);
  },

  async upsertPreference(
    db: Executor,
    userId: string,
    p: { kind: PreferenceRow["kind"]; email: boolean; push: boolean },
  ) {
    await db
      .insert(notificationPrefs)
      .values({ userId, ...p })
      .onConflictDoUpdate({
        target: [notificationPrefs.userId, notificationPrefs.kind],
        set: { email: p.email, push: p.push },
      });
  },

  /* ───── Push subscriptions ───── */

  async upsertSubscription(
    db: Executor,
    sub: { userId: string; endpoint: string; p256dh: string; auth: string; userAgent: string | null },
  ) {
    await db
      .insert(pushSubscriptions)
      .values(sub)
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: { userId: sub.userId, p256dh: sub.p256dh, auth: sub.auth },
      });
  },

  async deleteSubscription(db: Executor, userId: string, endpoint: string) {
    await db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
  },

  subscriptionsOf(db: Executor, userId: string) {
    return db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  },

  async deleteSubscriptionById(db: Executor, id: string) {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, id));
  },

  /* ───── Delivery (worker) ───── */

  /** Locks up to `limit` notifications with pending email or push (`FOR UPDATE SKIP LOCKED`). */
  claimPending(tx: Executor, limit: number): Promise<PendingDeliveryRow[]> {
    return tx
      .select({ n: notifications, user: users })
      .from(notifications)
      .innerJoin(users, eq(users.id, notifications.userId))
      .where(or(eq(notifications.emailState, "pending"), eq(notifications.pushState, "pending")))
      .orderBy(notifications.id)
      .limit(limit)
      .for("update", { of: notifications, skipLocked: true });
  },

  async setDeliveryStates(db: Executor, id: number, states: { emailState?: DeliveryState; pushState?: DeliveryState }) {
    await db.update(notifications).set(states).where(eq(notifications.id, id));
  },

  /* ───── Broadcast audiences ───── */

  async courseExists(db: Executor, courseId: string) {
    const [row] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId));
    return !!row;
  },

  async universityStudentIds(db: Executor, universityId: string) {
    const rows = await db
      .select({ id: studentProfiles.userId })
      .from(studentProfiles)
      .where(eq(studentProfiles.universityId, universityId));
    return rows.map((r) => r.id);
  },

  async activeUserIds(db: Executor) {
    const rows = await db.select({ id: users.id }).from(users).where(eq(users.status, "active"));
    return rows.map((r) => r.id);
  },
};
