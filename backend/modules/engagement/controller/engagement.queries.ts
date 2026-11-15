import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as engagement from "@/server/modules/engagement/service/engagement.service";
import * as notifications from "@/server/modules/notifications/service/notifications.service";
import * as qa from "@/server/modules/engagement/service/qa.service";

/** Request-time reads for S9 screens (never cached: they are per user). Render inside <Suspense>. */

const viewer = (u: CurrentUser) => ({ id: u.id, roles: u.roles, email: u.email });

/** `/app/learning`: enrolled courses with % done and the lesson to continue. */
export const loadMyLearning = (user: CurrentUser) => engagement.listMyLearning(db(), user);
export const loadCourseProgress = (user: CurrentUser, courseId: string) =>
  engagement.getCourseProgress(db(), user, courseId);
export const loadHistory = (user: CurrentUser) => engagement.listHistory(db(), user);
export const loadFavorites = (user: CurrentUser) => engagement.listFavorites(db(), user);
export const loadIsFavorite = (user: CurrentUser | null, lessonId: string) =>
  engagement.isFavorite(db(), user, lessonId);

/** Lesson Q&A; throws ForbiddenError for viewers without access (show the "enroll to ask" box instead). */
export const loadLessonQuestions = (user: CurrentUser, lessonId: string) =>
  qa.listLessonQuestions(db(), viewer(user), lessonId);
/** `/teach/questions`: unanswered questions in the user's courses. */
export const loadQaInbox = (user: CurrentUser) => qa.listQaInbox(db(), user);

export const loadNotifications = (user: CurrentUser, opts?: { before?: number; limit?: number }) =>
  notifications.listNotifications(db(), user, opts);
export const loadUnreadCount = (user: CurrentUser | null) => notifications.unreadCount(db(), user);
export const loadNotificationPrefs = (user: CurrentUser) => notifications.getPreferences(db(), user);
export const loadVapidPublicKey = () => notifications.vapidPublicKey();
