"use server";

import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/server/db/client";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";
import { THEME_CACHE_TAG } from "@shared/themes";
import * as reports from "@/server/modules/reports/service/reports.service";
import {
  activateTheme,
  resetThemeOverrides,
  saveThemeOverrides,
} from "@/server/modules/settings/service/themes.service";
import { toActionError, type ActionResult } from "@/server/common/action-result";

/** Admin reports, audit log and Theme Studio (S10). Permissions are checked in the services. */
async function run<T>(fn: (actor: CurrentUser) => Promise<T>, refreshTheme = false): Promise<ActionResult<T>> {
  const actor = await getCurrentUser();
  if (!actor) return { ok: false, error: "unauthenticated" };
  try {
    const data = await fn(actor);
    if (refreshTheme) {
      updateTag(THEME_CACHE_TAG);
      // Prerendered public pages bake the <html> theme into their shell; regenerate them too.
      for (const locale of ["ar", "en"]) revalidatePath(`/${locale}`, "layout");
    }
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

/* Reports with filters the page changes on the client (date range, grouping). */
export const revenueReportAction = async (input: { from?: string; to?: string; groupBy?: "day" | "month" }) =>
  run((a) => reports.revenueReport(db(), a, input));
export const auditLogAction = async (input: unknown) => run((a) => reports.listAuditLog(db(), a, input));

/* Theme Studio (FR-121, RULE-020): every change applies to all visitors at once. */
export const activateThemeAction = async (id: string) => run((a) => activateTheme(db(), a, String(id)), true);
export const saveThemeOverridesAction = async (id: string, overrides: unknown) =>
  run((a) => saveThemeOverrides(db(), a, String(id), overrides), true);
export const resetThemeOverridesAction = async (id: string) =>
  run((a) => resetThemeOverrides(db(), a, String(id)), true);
