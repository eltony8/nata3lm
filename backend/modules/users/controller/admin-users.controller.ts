"use server";

import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import type { Role } from "@/server/common/permissions";
import { resetDevices, setRole, setUserStatus } from "@/server/modules/users/service/users.service";
import { deleteAccount } from "@/server/modules/users/service/account-deletion.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Admin user-management actions. Permissions are enforced inside the services. */

async function run<T>(fn: (actor: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) => Promise<T>) {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" } as const;
  try {
    return { ok: true, data: await fn(actor) } as const;
  } catch (error) {
    return toActionError(error);
  }
}

export async function adminResetDevices(userId: string): Promise<ActionResult<number>> {
  return run((actor) => resetDevices(db(), actor, String(userId)));
}

export async function adminSetStatus(userId: string, status: "active" | "suspended"): Promise<ActionResult> {
  if (status !== "active" && status !== "suspended") return { ok: false, error: "invalid" };
  return run(async (actor) => {
    await setUserStatus(db(), actor, String(userId), status);
    return undefined;
  });
}

export async function adminSetRole(userId: string, role: Role, granted: boolean): Promise<ActionResult> {
  return run(async (actor) => {
    await setRole(db(), actor, String(userId), role, Boolean(granted));
    return undefined;
  });
}

/** Super admin deletes an account (RULE-019); `confirmEmail` must equal that account's email. */
export async function adminDeleteAccount(userId: string, confirmEmail: string): Promise<ActionResult> {
  return run(async (actor) => {
    await deleteAccount(db(), actor, { userId: String(userId), confirmEmail });
    return undefined;
  });
}
