import type { CurrentUser } from "@/server/auth/session";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { can, canEnterAdmin } from "@/server/permissions";

export function getAppNav(user: CurrentUser, locale: Locale, dict: Dictionary, currentPath: string) {
  const nav = [{ href: `/${locale}/app`, label: dict.app.nav.home, current: currentPath === `/${locale}/app` }];

  if (can(user, "courses.create") || can(user, "courses.manage_any")) {
    nav.push({
      href: `/${locale}/teach`,
      label: dict.teach.nav,
      current: currentPath.startsWith(`/${locale}/teach`) && !currentPath.startsWith(`/${locale}/teach/grading`),
    });
    // T-010: grading queue for teachers, course assistants and admins.
    nav.push({
      href: `/${locale}/teach/grading`,
      label: locale === "ar" ? "التصحيح" : "Grading",
      current: currentPath.startsWith(`/${locale}/teach/grading`),
    });
  }

  nav.push(
    {
      href: `/${locale}/app/onboarding`,
      label: dict.app.nav.onboarding,
      current: currentPath === `/${locale}/app/onboarding`,
    },
    {
      href: `/${locale}/app/devices`,
      label: dict.app.nav.devices,
      current: currentPath === `/${locale}/app/devices`,
    },
  );

  return { nav, isAdmin: canEnterAdmin(user) };
}
