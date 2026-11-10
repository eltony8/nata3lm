"use server";

import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { saveProfile, type ProfileInput } from "@/server/services/profiles";
import { revokeDevice } from "@/server/services/users";
import { toActionError, type ActionResult } from "./result";

/**
 * Student account actions. Called from client components (forms, buttons).
 * Each one re-reads the session; never trust an id sent by the browser for "who am I".
 */

export async function saveMyProfile(input: ProfileInput): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  try {
    await saveProfile(db(), user, user.id, input);
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function signOutDevice(sessionId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (typeof sessionId !== "string" || sessionId.length > 200) return { ok: false, error: "invalid" };
  try {
    await revokeDevice(db(), user, sessionId);
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
