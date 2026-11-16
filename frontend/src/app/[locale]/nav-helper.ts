import type { CurrentUser } from "@/server/auth/session";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { can, canEnterAdmin } from "@/server/common/permissions";

export function getAppNav(user: CurrentUser, locale: Locale, dict: Dictionary, currentPath: string) {
  const nav = [{ href: `/${locale}/app`, label: dict.app.nav.home, current: currentPath === `/${locale}/app` }];
  // T-013: my subjects (continue where you left off) and notifications.
  nav.push(
    {
      href: `/${locale}/app/learning`,
      label: locale === "ar" ? "موادي" : "My subjects",
      current: ["learning", "favorites", "history"].some((p) => currentPath.startsWith(`/${locale}/app/${p}`)),
    },
    {
      href: `/${locale}/app/rewards`,
      label: locale === "ar" ? "نقاطي" : "My rewards",
      current: currentPath.startsWith(`/${locale}/app/rewards`),
    },
    {
      href: `/${locale}/app/notifications`,
      label: locale === "ar" ? "الإشعارات" : "Notifications",
      current:
        currentPath.startsWith(`/${locale}/app/notifications`) || currentPath.startsWith(`/${locale}/app/settings`),
    },
  );

  if (can(user, "courses.create") || can(user, "courses.manage_any")) {
    nav.push({
      href: `/${locale}/teach`,
      label: dict.teach.nav,
      current:
        currentPath.startsWith(`/${locale}/teach`) &&
        !currentPath.startsWith(`/${locale}/teach/grading`) &&
        !currentPath.startsWith(`/${locale}/teach/questions`),
    });
    // T-010: grading queue for teachers, course assistants and admins.
    nav.push({
      href: `/${locale}/teach/grading`,
      label: locale === "ar" ? "التصحيح" : "Grading",
      current: currentPath.startsWith(`/${locale}/teach/grading`),
    });
    nav.push({
      href: `/${locale}/teach/packages`,
      label: locale === "ar" ? "باكدجات موادي" : "My packages",
      current: currentPath.startsWith(`/${locale}/teach/packages`),
    });
    // T-013: questions waiting for an answer.
    nav.push({
      href: `/${locale}/teach/questions`,
      label: locale === "ar" ? "أسئلة الطلاب" : "Questions",
      current: currentPath.startsWith(`/${locale}/teach/questions`),
    });
  }

  nav.push(
    {
      href: `/${locale}/app/payments`,
      label: dict.payments.title,
      current: currentPath === `/${locale}/app/payments`,
    },
    {
      href: `/${locale}/app/wallet`,
      label: locale === "ar" ? "محفظتي" : "My wallet",
      current: currentPath === `/${locale}/app/wallet`,
    },
    {
      href: `/${locale}/app/redeem`,
      label: dict.redeem.title,
      current: currentPath === `/${locale}/app/redeem`,
    },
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

  // T-014: admin dashboard (links to reports, audit log, Theme Studio) and the marketer dashboard.
  if (canEnterAdmin(user))
    nav.push({
      href: `/${locale}/admin`,
      label: locale === "ar" ? "لوحة التحكم" : "Dashboard",
      current: currentPath === `/${locale}/admin` || currentPath.startsWith(`/${locale}/admin/reports`),
    });
  if (user.roles.includes("marketer"))
    nav.push({
      href: `/${locale}/app/marketing`,
      label: locale === "ar" ? "التسويق" : "Marketing",
      current: currentPath.startsWith(`/${locale}/app/marketing`),
    });

  // T-015: account page (profile links and "delete my account").
  nav.push({
    href: `/${locale}/app/account`,
    label: locale === "ar" ? "حسابي" : "My account",
    current: currentPath.startsWith(`/${locale}/app/account`),
  });

  return { nav, isAdmin: canEnterAdmin(user) };
}
