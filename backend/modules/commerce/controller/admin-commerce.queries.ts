import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as svc from "@/server/modules/commerce/service/admin-commerce.service";
import { listInstallments } from "@/server/modules/commerce/service/installments-admin.service";
import { getSetting } from "@/server/modules/settings/service/settings.service";
import { listCoursesForHomeAdmin } from "@/server/modules/catalog/service/catalog-public.service";

/** Admin commerce screens (request-time, permission-checked in the services). */
export const loadCoupons = (user: CurrentUser) => svc.listCouponsWithUse(db(), user);
export const loadMarketerCodes = (user: CurrentUser) => svc.listMarketerCodes(db(), user);
export const loadRefunds = (user: CurrentUser, status?: "pending" | "approved" | "rejected") =>
  svc.listRefundsDetailed(db(), user, status);
export const loadInstallments = (user: CurrentUser, statuses?: ("due" | "overdue" | "upcoming")[]) =>
  listInstallments(db(), user, statuses);
export const loadSiteSettingsForAdmin = () => getSetting(db(), "site");
export const loadVideoSecurity = () => getSetting(db(), "video_security");
export const loadHomeSettingsForAdmin = async () => {
  const [home, site, courses] = await Promise.all([
    getSetting(db(), "home"),
    getSetting(db(), "site"),
    listCoursesForHomeAdmin(db()),
  ]);
  return { home, site, courses };
};
