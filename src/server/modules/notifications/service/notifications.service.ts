import { z } from "zod";
import type { Db } from "@/server/db/client";
import { notificationKinds } from "@/server/modules/notifications/dto/notifications.dto";
import { assertCan, ForbiddenError, type Actor } from "@/server/common/permissions";
import { sendEmail } from "@/server/integrations/email";
import { sendPush, type PushResult } from "@/server/integrations/push";
import {
  broadcastInput,
  endpointInput,
  markReadInput,
  prefsInput,
  subscriptionInput,
  type DeliveryResult,
  type NotificationInput,
  type NotificationKind,
  type NotificationPageDto,
  type PreferenceDto,
} from "@/server/modules/notifications/dto/notifications.dto";
import { notificationsMapper } from "@/server/modules/notifications/mapper/notifications.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { enrollmentsRepository } from "@/server/modules/commerce/repository/enrollments.repository";
import {
  notificationsRepository as repo,
  type DeliveryState,
} from "@/server/modules/notifications/repository/notifications.repository";
import type { Executor } from "@/server/common/executor";

/**
 * Notifications (FR-093). `notify` writes in-app rows inside the caller's transaction (so a rolled-back
 * action never notifies). Email and push are sent later by the worker job `notifications.deliver`,
 * honoring each user's per-kind preferences. In-app notifications can't be turned off.
 */

export type {
  DeliveryResult,
  NotificationInput,
  NotificationKind,
} from "@/server/modules/notifications/dto/notifications.dto";

/** Kinds that only ever go in-app (nothing worth an email). */
const IN_APP_ONLY: readonly NotificationKind[] = ["new_question"];

export async function notify(db: Executor, userIds: readonly string[], input: NotificationInput) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return 0;
  const inAppOnly = IN_APP_ONLY.includes(input.kind);
  await repo.insertMany(
    db,
    ids.map((userId) => notificationsMapper.toNewRow(userId, input, inAppOnly)),
  );
  return ids.length;
}

/** Active students of a course (whole-course or single-lesson enrollments). */
export const enrolledUserIds = (db: Executor, courseId: string, now = new Date()) =>
  enrollmentsRepository.activeUserIds(db, courseId, now);

/* ───────────── Bell (in-app) ───────────── */

export async function listNotifications(
  db: Db,
  actor: Actor | null,
  opts: { before?: number; limit?: number; unreadOnly?: boolean } = {},
): Promise<NotificationPageDto> {
  if (!actor) throw new ForbiddenError("self");
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const items = await repo.page(db, actor.id, { before: opts.before, unreadOnly: opts.unreadOnly, limit: limit + 1 });
  return {
    items: items.slice(0, limit),
    nextBefore: items.length > limit ? items[limit - 1].id : null,
    unread: await unreadCount(db, actor),
  };
}

export async function unreadCount(db: Db, actor: Actor | null) {
  if (!actor) return 0;
  return repo.unreadCount(db, actor.id);
}

/** Marks the given notifications (or all, without ids) as read. Only the owner's rows change. */
export async function markRead(db: Db, actor: Actor | null, ids?: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const list = ids === undefined ? undefined : markReadInput.parse(ids);
  return { marked: await repo.markRead(db, actor.id, list) };
}

/* ───────────── Preferences ───────────── */

/** Kinds a user can switch email/push off for (all except in-app-only ones). */
export const configurableKinds = notificationKinds.filter((k) => !IN_APP_ONLY.includes(k));

export async function getPreferences(db: Db, actor: Actor | null): Promise<PreferenceDto[]> {
  if (!actor) throw new ForbiddenError("self");
  return notificationsMapper.toPreferences(configurableKinds, await repo.preferencesOf(db, [actor.id]));
}

export async function setPreferences(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const prefs = prefsInput.parse(input).filter((p) => configurableKinds.includes(p.kind));
  for (const p of prefs) await repo.upsertPreference(db, actor.id, p);
  return getPreferences(db, actor);
}

/* ───────────── Push subscriptions ───────────── */

/** Saves the browser's PushSubscription (from `pushManager.subscribe`). Re-subscribing moves it to this user. */
export async function savePushSubscription(db: Db, actor: Actor | null, input: unknown, userAgent?: string | null) {
  if (!actor) throw new ForbiddenError("self");
  const sub = subscriptionInput.parse(input);
  await repo.upsertSubscription(db, {
    userId: actor.id,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    userAgent: userAgent?.slice(0, 300) ?? null,
  });
  return { saved: true };
}

export async function removePushSubscription(db: Db, actor: Actor | null, endpoint: unknown) {
  if (!actor) throw new ForbiddenError("self");
  await repo.deleteSubscription(db, actor.id, endpointInput.parse(endpoint));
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

function nextState(state: DeliveryState, send: boolean): DeliveryState {
  if (state !== "pending") return state;
  return send ? "sent" : "skipped";
}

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
    const rows = await repo.claimPending(tx, opts.limit ?? 200);
    if (!rows.length) return [];
    const prefs = await repo.preferencesOf(
      tx,
      rows.map((r) => r.user.id),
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
      await repo.setDeliveryStates(tx, p.n.id, {
        emailState: nextState(p.n.emailState, p.email),
        pushState: nextState(p.n.pushState, p.push),
      });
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
      const subs = await repo.subscriptionsOf(db, user.id);
      const payload = JSON.stringify({ title, body, url, tag: `n${n.id}` });
      let anyFailed = false;
      for (const sub of subs) {
        const r = await push(sub, payload);
        if (r === "gone") await repo.deleteSubscriptionById(db, sub.id);
        else if (r === "failed") anyFailed = true;
        else result.pushes++;
      }
      if (anyFailed) {
        result.failed++;
        await repo.setDeliveryStates(db, n.id, { pushState: "failed" });
      }
    }
  }
  return result;
}

/* ───────────── Broadcast (FR-106) ───────────── */

/** Sends an announcement to everyone, one course's students, or one university's students (admins). */
export async function broadcast(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "notifications.broadcast");
  const data = broadcastInput.parse(input);
  return db.transaction(async (tx) => {
    let ids: string[];
    if (data.audience.type === "course") {
      if (!(await repo.courseExists(tx, data.audience.courseId)))
        throw new z.ZodError([{ code: "custom", path: ["audience", "courseId"], message: "not_found", input: null }]);
      ids = await enrolledUserIds(tx, data.audience.courseId);
    } else if (data.audience.type === "university") {
      ids = await repo.universityStudentIds(tx, data.audience.universityId);
    } else {
      ids = await repo.activeUserIds(tx);
    }
    const sent = await notify(tx, ids, { kind: "broadcast", ...data });
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "notification.broadcast",
      entity: "notifications",
      entityId: data.audience.type,
      after: { audience: data.audience, titleEn: data.titleEn, recipients: sent },
    });
    return { recipients: sent };
  });
}
