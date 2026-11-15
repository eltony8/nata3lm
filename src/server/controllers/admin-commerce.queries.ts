import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import * as svc from "@/server/services/admin-commerce.service";
import { listInstallments } from "@/server/services/installments-admin.service";
import { getSetting } from "@/server/services/settings.service";
import { listCoursesForHomeAdmin } from "@/server/services/catalog-public.service";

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
  const [home, courses] = await Promise.all([getSetting(db(), "home"), listCoursesForHomeAdmin(db())]);
  return { home, courses };
};
