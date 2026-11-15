import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as reports from "@/server/modules/reports/service/reports.service";
import { getThemeStudioState } from "@/server/modules/settings/service/themes.service";
import { loadTheme } from "@/themes/registry";
import { mergeOptions, overridesToCssVars } from "@/themes/options";

/**
 * Admin dashboards and reports (S10). Request-time (per user, permission-checked in the services).
 * Render inside <Suspense>. Each throws ForbiddenError when the user lacks the capability.
 */

export const loadAdminOverview = (user: CurrentUser) => reports.adminOverview(db(), user);
/** `/admin/reports/revenue` (super admin): `range` = { from?, to?, groupBy? } from the URL. */
export const loadRevenueReport = (user: CurrentUser, range?: { from?: string; to?: string; groupBy?: string }) =>
  reports.revenueReport(db(), user, range);
export const loadEarningsReport = (user: CurrentUser) => reports.earningsReport(db(), user);
export const loadCourseProgressReport = (user: CurrentUser, courseId: string) =>
  reports.courseProgressReport(db(), user, courseId);
export const loadVideoReport = (user: CurrentUser, courseId?: string) => reports.videoReport(db(), user, courseId);
export const loadStudentsReport = (user: CurrentUser) => reports.studentsReport(db(), user);
export const loadAuditLog = (user: CurrentUser, filter?: Record<string, string | undefined>) =>
  reports.listAuditLog(db(), user, filter);
export const loadAuditFacets = (user: CurrentUser) => reports.auditFacets(db(), user);

/* Role dashboards */
export const loadPlatformCharts = (user: CurrentUser) => reports.platformCharts(db(), user);
export const loadTeacherCharts = (user: CurrentUser) => reports.teacherCharts(db(), user);
export const loadTeacherDashboard = (user: CurrentUser) => reports.teacherDashboard(db(), user);
export const loadMarketerDashboard = (user: CurrentUser) => reports.marketerDashboard(db(), user);

/**
 * Theme Studio: every installed theme with its manifest, saved overrides, the merged options
 * and the CSS variables the overrides produce (for live previews inside the studio).
 */
export async function loadThemeStudio(user: CurrentUser) {
  const state = await getThemeStudioState(db(), user);
  const themes = await Promise.all(
    state.themes.map(async (t) => {
      const mod = await loadTheme(t.id);
      return {
        ...t,
        manifest: mod.manifest,
        options: mergeOptions(mod.manifest.defaults, t.overrides),
        cssVars: overridesToCssVars(t.overrides),
      };
    }),
  );
  return { activeId: state.activeId, themes };
}
