import type { CurrentUser } from "@/server/auth/session";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { can, canEnterAdmin, capabilitiesOf } from "@/server/common/permissions";

export function getAppNav(user: CurrentUser, locale: Locale, dict: Dictionary, currentPath: string) {
  const isAdmin = canEnterAdmin(user);
  const nav: { href: string; label: string; current: boolean }[] = [];

  if (!isAdmin) {
    nav.push(
      { href: `/${locale}/app`, label: dict.app.nav.home, current: currentPath === `/${locale}/app` },
      // T-013: my subjects (continue where you left off) and notifications.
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
    );
  }

  nav.push({
    href: `/${locale}/app/notifications`,
    label: locale === "ar" ? "الإشعارات" : "Notifications",
    current:
      currentPath.startsWith(`/${locale}/app/notifications`) || currentPath.startsWith(`/${locale}/app/settings`),
  });

  if (can(user, "courses.create") || can(user, "courses.manage_any")) {
    nav.push({
      href: `/${locale}/teach`,
      label: dict.teach.nav,
      current:
        currentPath.startsWith(`/${locale}/teach`) &&
        !currentPath.startsWith(`/${locale}/teach/grading`) &&
        !currentPath.startsWith(`/${locale}/teach/packages`) &&
        !currentPath.startsWith(`/${locale}/teach/question-bank`) &&
        !currentPath.startsWith(`/${locale}/teach/questions`),
    });
    nav.push({
      href: `/${locale}/teach/question-bank`,
      label: locale === "ar" ? "بنك الأسئلة" : "Question Bank",
      current: currentPath.startsWith(`/${locale}/teach/question-bank`),
    });
    // T-010: grading queue for teachers, course assistants (admins use /admin/submissions).
    if (!isAdmin) {
      nav.push({
        href: `/${locale}/teach/grading`,
        label: locale === "ar" ? "التصحيح" : "Grading",
        current: currentPath.startsWith(`/${locale}/teach/grading`),
      });
    }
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

  if (!isAdmin) {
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
    );
  }

  if (!isAdmin) {
    nav.push({
      href: `/${locale}/app/devices`,
      label: dict.app.nav.devices,
      current: currentPath === `/${locale}/app/devices`,
    });
  }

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

  return { nav, isAdmin, capabilities: capabilitiesOf(user) };
}
