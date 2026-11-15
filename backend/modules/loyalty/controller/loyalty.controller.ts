"use server";

import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import * as loyalty from "@/server/modules/loyalty/service/loyalty.service";
import { setSetting } from "@/server/modules/settings/service/settings.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Loyalty points: redeem (students), adjust and configure (admins). */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    return { ok: true, data: await fn(actor) };
  } catch (error) {
    return toActionError(error);
  }
}

export const redeemPointsAction = async (points: number) => run((a) => loyalty.redeemPoints(db(), a, points));
export const adjustPointsAction = async (input: { userId?: string; email?: string; points: number; note: string }) =>
  run((a) => loyalty.adjustPoints(db(), a, input));
/** Super admin: earning rules, conversion rate and tiers (validated by the settings schema). */
export const saveLoyaltySettingsAction = async (value: unknown) => run((a) => setSetting(db(), a, "loyalty", value));
