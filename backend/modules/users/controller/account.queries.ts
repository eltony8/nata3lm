import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import { getProfile, getReferenceData } from "@/server/modules/users/service/profiles.service";
import { listDevices, listUsers } from "@/server/modules/users/service/users.service";

/**
 * Read-side helpers for pages (server components). Each takes the current user from
 * `getCurrentUser()`/`requireUser()` so pages never pass ids they got from the URL as "me".
 */

export async function loadOnboarding(user: CurrentUser) {
  const [profile, reference] = await Promise.all([getProfile(db(), user.id), getReferenceData(db())]);
  return { profile, reference };
}

export async function loadMyDevices(user: CurrentUser) {
  const devices = await listDevices(db(), user, user.id);
  return devices.map((d) => ({ ...d, current: d.id === user.sessionId }));
}

export async function loadAdminUsers(user: CurrentUser, query: { q?: string; page?: string }) {
  return listUsers(db(), user, query);
}

export async function loadUserDevices(user: CurrentUser, userId: string) {
  return listDevices(db(), user, userId);
}
