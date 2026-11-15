import "server-only";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import {
  getLessonForEditor,
  getLessonForPlayer,
  listPendingRevisions,
} from "@/server/modules/lessons/service/lessons.service";

/**
 * Lesson player data for the current viewer (signed in or not). Request-time and never cached:
 * it reads the session and returns signed URLs. Render inside <Suspense>.
 */
export async function loadLessonPlayer(courseSlug: string, lessonSlug: string) {
  const user = await getCurrentUser();
  return getLessonForPlayer(
    db(),
    user ? { id: user.id, roles: user.roles, email: user.email } : null,
    courseSlug,
    lessonSlug,
  );
}

export async function loadLessonEditor(user: CurrentUser, lessonId: string) {
  return getLessonForEditor(db(), user, lessonId);
}

export async function loadPendingRevisions(user: CurrentUser) {
  return listPendingRevisions(db(), user);
}
