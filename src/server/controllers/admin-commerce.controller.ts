"use server";

import { updateTag } from "next/cache";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { saveMarketerCodeByEmail } from "@/server/services/admin-commerce.service";
import { setSetting } from "@/server/services/settings.service";
import { SITE_TAG } from "@/server/controllers/site.queries";
import { CATALOG_TAG } from "@/server/controllers/catalog.queries";
import { toActionError, type ActionResult } from "./result";

async function run<T>(fn: (actor: CurrentUser) => Promise<T>): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    return { ok: true, data: await fn(actor) };
  } catch (error) {
    return toActionError(error);
  }
}

export const saveMarketerByEmailAction = async (
  input: { email: string; code: string; commissionBps: number; studentDiscountBps?: number; active?: boolean },
  id?: string,
) => run((a) => saveMarketerCodeByEmail(db(), a, input, id).then((r) => ({ id: r.id })));

/** Super admin: contact, social links, announcement bar, WhatsApp button. Refreshes every page. */
export const saveSiteSettingsAction = async (value: unknown) =>
  run(async (a) => {
    await setSetting(db(), a, "site", value);
    updateTag(SITE_TAG);
    return { saved: true };
  });

/** Super admin: home page subjects (order, manual/auto) and stats/charts. Refreshes the home page. */
export const saveHomeSettingsAction = async (value: unknown) =>
  run(async (a) => {
    await setSetting(db(), a, "home", value);
    updateTag(CATALOG_TAG);
    return { saved: true };
  });
