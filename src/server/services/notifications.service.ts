import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  auditLog,
  courses,
  enrollments,
  notificationKinds,
  notificationPrefs,
  notifications,
  pushSubscriptions,
  studentProfiles,
  users,
} from "@/server/db/schema";
import { assertCan, ForbiddenError, type Actor } from "@/server/permissions";
import { sendEmail } from "@/server/integrations/email";
import { sendPush, type PushResult } from "@/server/integrations/push";

/**
 * Notifications (FR-093). `notify` writes in-app rows inside the caller's transaction (so a rolled-back
 * action never notifies). Email and push are sent later by the worker job `notifications.deliver`,
 * honoring each user's per-kind preferences. In-app notifications can't be turned off.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export type NotificationKind = (typeof notificationKinds)[number];

export type NotificationInput = {
  kind: NotificationKind;
  titleAr: string;
  titleEn: string;
  bodyAr?: string;
  bodyEn?: string;
  /** Site path without the locale prefix, e.g. `/app/orders`. */
  link?: string | null;
};

/** Kinds that only ever go in-app (nothing worth an email). */
const IN_APP_ONLY: readonly NotificationKind[] = ["new_question"];

export async function notify(db: DbOrTx, userIds: readonly string[], input: NotificationInput) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return 0;
  const inAppOnly = IN_APP_ONLY.includes(input.kind);
  const rows = ids.map((userId) => ({
    userId,
    kind: input.kind,
    titleAr: input.titleAr.slice(0, 200),
    titleEn: input.titleEn.slice(0, 200),
    bodyAr: (input.bodyAr ?? "").slice(0, 2000),
    bodyEn: (input.bodyEn ?? "").slice(0, 2000),
    link: input.link ?? null,
    emailState: inAppOnly ? ("skipped" as const) : ("pending" as const),
    pushState: "pending" as const,
  }));
  // Chunk so a broadcast to thousands stays under the parameter limit.
  for (let i = 0; i < rows.length; i += 500) await db.insert(notifications).values(rows.slice(i, i + 500));
  return ids.length;
}

/** Active students of a course (whole-course or single-lesson enrollments). */
export async function enrolledUserIds(db: DbOrTx, courseId: string, now = new Date()) {
  const rows = await db
    .selectDistinct({ id: enrollments.userId })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.courseId, courseId),
        eq(enrollments.status, "active"),
        or(isNull(enrollments.endsAt), gt(enrollments.endsAt, now)),
      ),
    );
  return rows.map((r) => r.id);
}

/* ───────────── Bell (in-app) ───────────── */

export async function listNotifications(
  db: Db,
  actor: Actor | null,
  opts: { before?: number; limit?: number; unreadOnly?: boolean } = {},
) {
  if (!actor) throw new ForbiddenError("self");
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const items = await db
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
        eq(notifications.userId, actor.id),
        opts.before ? lt(notifications.id, opts.before) : undefined,
        opts.unreadOnly ? isNull(notifications.readAt) : undefined,
      ),
    )
    .orderBy(desc(notifications.id))
    .limit(limit + 1);
  return {
    items: items.slice(0, limit),
    nextBefore: items.length > limit ? items[limit - 1].id : null,
    unread: await unreadCount(db, actor),
  };
}

export async function unreadCount(db: Db, actor: Actor | null) {
  if (!actor) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, actor.id), isNull(notifications.readAt)));
  return row.n;
}

/** Marks the given notifications (or all, without ids) as read. Only the owner's rows change. */
export async function markRead(db: Db, actor: Actor | null, ids?: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const list = ids === undefined ? undefined : z.array(z.number().int().positive()).max(200).parse(ids);
  const res = await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, actor.id),
        isNull(notifications.readAt),
        list ? inArray(notifications.id, list.length ? list : [-1]) : undefined,
      ),
    )
    .returning({ id: notifications.id });
  return { marked: res.length };
}

/* ───────────── Preferences ───────────── */

/** Kinds a user can switch email/push off for (all except in-app-only ones). */
export const configurableKinds = notificationKinds.filter((k) => !IN_APP_ONLY.includes(k));

export async function getPreferences(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const rows = await db.select().from(notificationPrefs).where(eq(notificationPrefs.userId, actor.id));
  const byKind = new Map(rows.map((r) => [r.kind, r]));
  return configurableKinds.map((kind) => ({
    kind,
    email: byKind.get(kind)?.email ?? true,
    push: byKind.get(kind)?.push ?? true,
  }));
}

const prefsInput = z
  .array(z.object({ kind: z.enum(notificationKinds), email: z.boolean(), push: z.boolean() }))
  .max(notificationKinds.length);

export async function setPreferences(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const prefs = prefsInput.parse(input).filter((p) => configurableKinds.includes(p.kind));
  for (const p of prefs) {
    await db
      .insert(notificationPrefs)
      .values({ userId: actor.id, ...p })
      .onConflictDoUpdate({
        target: [notificationPrefs.userId, notificationPrefs.kind],
        set: { email: p.email, push: p.push },
      });
  }
  return getPreferences(db, actor);
}

/* ───────────── Push subscriptions ───────────── */

const subscriptionInput = z.object({
  endpoint: z.url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Saves the browser's PushSubscription (from `pushManager.subscribe`). Re-subscribing moves it to this user. */
export async function savePushSubscription(db: Db, actor: Actor | null, input: unknown, userAgent?: string | null) {
  if (!actor) throw new ForbiddenError("self");
  const sub = subscriptionInput.parse(input);
  await db
    .insert(pushSubscriptions)
    .values({
      userId: actor.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent: userAgent?.slice(0, 300) ?? null,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId: actor.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
  return { saved: true };
}

export async function removePushSubscription(db: Db, actor: Actor | null, endpoint: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const ep = z.string().max(1000).parse(endpoint);
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, actor.id), eq(pushSubscriptions.endpoint, ep)));
  return { removed: true };
}

/** Public VAPID key for `pushManager.subscribe`; null when push isn't configured. */
export function vapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

/* ───────────── Delivery (worker) ───────────── */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function siteUrl() {
  return (process.env.BETTER_AUTH_URL ?? process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export type DeliveryResult = { emails: number; pushes: number; skipped: number; failed: number };

/**
 * Sends pending email and push for up to `limit` notifications. Rows are claimed with
 * `FOR UPDATE SKIP LOCKED`, so parallel workers never send the same one twice. Idempotent.
 */
export async function deliverPending(
  db: Db,
  opts: {
    limit?: number;
    push?: (sub: { endpoint: string; p256dh: string; auth: string }, payload: string) => Promise<PushResult>;
  } = {},
): Promise<DeliveryResult> {
  const result: DeliveryResult = { emails: 0, pushes: 0, skipped: 0, failed: 0 };
  const push = opts.push ?? sendPush;
  const pushEnabled = Boolean(opts.push) || Boolean(vapidPublicKey() && process.env.VAPID_PRIVATE_KEY);

  const claimed = await db.transaction(async (tx) => {
    const rows = await tx
      .select({ n: notifications, user: users })
      .from(notifications)
      .innerJoin(users, eq(users.id, notifications.userId))
      .where(or(eq(notifications.emailState, "pending"), eq(notifications.pushState, "pending")))
      .orderBy(notifications.id)
      .limit(opts.limit ?? 200)
      .for("update", { of: notifications, skipLocked: true });
    if (!rows.length) return [];
    const prefs = await tx
      .select()
      .from(notificationPrefs)
      .where(
        inArray(
          notificationPrefs.userId,
          rows.map((r) => r.user.id),
        ),
      );
    const pref = (userId: string, kind: string) => prefs.find((p) => p.userId === userId && p.kind === kind);
    const plan = rows.map(({ n, user }) => ({
      n,
      user,
      email: n.emailState === "pending" && (pref(user.id, n.kind)?.email ?? true) && user.status === "active",
      push: n.pushState === "pending" && (pref(user.id, n.kind)?.push ?? true) && pushEnabled,
    }));
    // Mark everything as handled now; failures are recorded below. A crash mid-send skips, never repeats.
    for (const p of plan) {
      await tx
        .update(notifications)
        .set({
          emailState: n2(p.n.emailState, p.email),
          pushState: n2(p.n.pushState, p.push),
        })
        .where(eq(notifications.id, p.n.id));
    }
    return plan;
  });

  for (const { n, user, email, push: wantPush } of claimed) {
    const ar = user.locale !== "en";
    const title = ar ? n.titleAr : n.titleEn;
    const body = ar ? n.bodyAr : n.bodyEn;
    const url = n.link ? `${siteUrl()}/${ar ? "ar" : "en"}${n.link}` : `${siteUrl()}/${ar ? "ar" : "en"}/app`;
    if (!email && !wantPush) result.skipped++;
    if (email) {
      await sendEmail(db, {
        to: user.email,
        kind: `notify.${n.kind}`,
        subject: title,
        text: `${body}\n\n${url}`.trim(),
        html: `<div dir="${ar ? "rtl" : "ltr"}"><p><strong>${esc(title)}</strong></p>${body ? `<p>${esc(body)}</p>` : ""}<p><a href="${esc(url)}">${ar ? "افتح في نتعلم" : "Open in Nata3lm"}</a></p></div>`,
      });
      result.emails++;
    }
    if (wantPush) {
      const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
      const payload = JSON.stringify({ title, body, url, tag: `n${n.id}` });
      let anyFailed = false;
      for (const sub of subs) {
        const r = await push(sub, payload);
        if (r === "gone") await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
        else if (r === "failed") anyFailed = true;
        else result.pushes++;
      }
      if (anyFailed) {
        result.failed++;
        await db.update(notifications).set({ pushState: "failed" }).where(eq(notifications.id, n.id));
      }
    }
  }
  return result;
}

function n2(state: string, send: boolean) {
  if (state !== "pending") return state as (typeof notifications.$inferSelect)["emailState"];
  return send ? ("sent" as const) : ("skipped" as const);
}

/* ───────────── Broadcast (FR-106) ───────────── */

const broadcastInput = z.object({
  audience: z.discriminatedUnion("type", [
    z.object({ type: z.literal("all") }),
    z.object({ type: z.literal("course"), courseId: z.uuid() }),
    z.object({ type: z.literal("university"), universityId: z.uuid() }),
  ]),
  titleAr: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  bodyAr: z.string().trim().max(2000).default(""),
  bodyEn: z.string().trim().max(2000).default(""),
  link: z
    .string()
    .regex(/^\/[a-zA-Z0-9/_\-?=&.%]*$/)
    .max(300)
    .nullable()
    .default(null),
});

/** Sends an announcement to everyone, one course's students, or one university's students (admins). */
export async function broadcast(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "notifications.broadcast");
  const data = broadcastInput.parse(input);
  return db.transaction(async (tx) => {
    let ids: string[];
    if (data.audience.type === "course") {
      const [course] = await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, data.audience.courseId));
      if (!course)
        throw new z.ZodError([{ code: "custom", path: ["audience", "courseId"], message: "not_found", input: null }]);
      ids = await enrolledUserIds(tx, course.id);
    } else if (data.audience.type === "university") {
      ids = (
        await tx
          .select({ id: studentProfiles.userId })
          .from(studentProfiles)
          .where(eq(studentProfiles.universityId, data.audience.universityId))
      ).map((r) => r.id);
    } else {
      ids = (await tx.select({ id: users.id }).from(users).where(eq(users.status, "active"))).map((r) => r.id);
    }
    const sent = await notify(tx, ids, { kind: "broadcast", ...data });
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "notification.broadcast",
      entity: "notifications",
      entityId: data.audience.type,
      after: { audience: data.audience, titleEn: data.titleEn, recipients: sent },
    });
    return { recipients: sent };
  });
}
