"use server";

import { headers } from "next/headers";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import * as engagement from "@/server/modules/engagement/service/engagement.service";
import * as notifications from "@/server/modules/notifications/service/notifications.service";
import * as qa from "@/server/modules/engagement/service/qa.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Progress, favorites, history, lesson Q&A and notifications (S9). Rules live in the services. */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    return { ok: true, data: await fn(actor) };
  } catch (error) {
    return toActionError(error);
  }
}

const viewer = (a: CurrentUser) => ({ id: a.id, roles: a.roles, email: a.email });

/* Progress (FR-090): call every ~15 s while watching/reading, and on "mark as done". */
export const saveProgress = async (
  lessonId: string,
  input: {
    positionSec?: number;
    watchedSec?: number;
    videoBps?: number;
    readBps?: number;
    checkPassed?: boolean;
    complete?: boolean;
  },
) => run((a) => engagement.recordProgress(db(), viewer(a), String(lessonId), input));

/* Favorites and history (FR-091) */
export const setFavorite = async (lessonId: string, on: boolean) =>
  run((a) => engagement.setFavorite(db(), viewer(a), String(lessonId), Boolean(on)));
export const clearHistory = async () => run((a) => engagement.clearHistory(db(), a));

/* Lesson Q&A (FR-092) */
export const askQuestion = async (lessonId: string, body: string) =>
  run((a) => qa.askQuestion(db(), viewer(a), String(lessonId), body));
export const answerQuestion = async (questionId: string, body: string) =>
  run((a) => qa.answerQuestion(db(), viewer(a), String(questionId), body));
export const setQaHidden = async (input: { target: "question" | "answer"; id: string; hidden: boolean }) =>
  run((a) => qa.setQaHidden(db(), a, input));

/* Notifications (FR-093) */
export const listNotifications = async (opts: { before?: number; unreadOnly?: boolean } = {}) =>
  run((a) =>
    notifications.listNotifications(db(), a, {
      before: typeof opts.before === "number" ? opts.before : undefined,
      unreadOnly: Boolean(opts.unreadOnly),
    }),
  );
export const markNotificationsRead = async (ids?: number[]) => run((a) => notifications.markRead(db(), a, ids));
export const saveNotificationPrefs = async (prefs: { kind: string; email: boolean; push: boolean }[]) =>
  run((a) => notifications.setPreferences(db(), a, prefs));
export const savePushSubscription = async (subscription: unknown) =>
  run(async (a) => notifications.savePushSubscription(db(), a, subscription, (await headers()).get("user-agent")));
export const removePushSubscription = async (endpoint: string) =>
  run((a) => notifications.removePushSubscription(db(), a, endpoint));

/* Broadcast (FR-106, admins) */
export const broadcast = async (input: unknown) => run((a) => notifications.broadcast(db(), a, input));
