import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/engagement/NotificationBell";
import { SignOutButton } from "./SignOutButton";
import { MobileMenu } from "./MobileMenu";

export function AppShell({ dict, locale, user, nav, isAdmin, children }: AppShellProps) {
  const signOutLabel = (dict.app as { signOut?: string })?.signOut ?? (locale === "ar" ? "تسجيل خروج" : "Logout");
  const otherLocale = locale === "ar" ? "en" : "ar";

  return (
    <div className="flex min-h-screen bg-[#f8f6fc] text-[#1e1035]">
      {/* Desktop LearnX Purple Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col bg-gradient-to-b from-[#6b1484] via-[#610e78] to-[#510866] text-white shadow-2xl lg:flex">
        {/* Brand Header */}
        <div className="flex h-20 items-center justify-between px-6">
          <Link href={`/${locale}/app`} className="flex items-center gap-2 text-white no-underline">
            <Logo size={34} />
          </Link>
        </div>

        {/* Navigation list */}
        <nav aria-label={dict.nav.main} className="flex-1 overflow-y-auto px-4 py-3">
          <ul className="flex flex-col gap-2">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.current ? "page" : undefined}
                  className="flex min-h-[46px] items-center gap-3.5 rounded-full px-5 text-xs font-bold text-purple-100/90 no-underline transition-all hover:bg-white/10 hover:text-white aria-[current=page]:bg-[#4c0560] aria-[current=page]:text-white aria-[current=page]:shadow-inner"
                >
                  <span className="size-2 shrink-0 rounded-full bg-amber-400 opacity-80" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Admin Management Section */}
          {isAdmin && (
            <div className="mt-6 border-t border-purple-400/20 pt-4">
              <p className="px-4 pb-2 text-[11px] font-extrabold tracking-wider text-purple-300 uppercase">
                {dict.admin.title}
              </p>
              <ul className="flex flex-col gap-1">
                <li>
                  <Link
                    href={`/${locale}/admin`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/users`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "المستخدمين والأدوار" : "Users & Roles"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/courses`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "المواد الدراسية" : "Courses"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/catalog`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "الجامعات والمسارات" : "Universities & Tracks"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/reviews`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "مراجعة المواد الجديدة" : "Course Reviews"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/revisions`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "مراجعة تعديلات الدروس" : "Lesson Revisions"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/payments`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.payments.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/products`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.products.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/codes`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.codes.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/activate`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.manualActivate.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/reports/revenue`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "التقارير والأرباح" : "Reports & Revenue"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/broadcast`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "إرسال إشعار عام" : "Broadcast Notification"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/themes`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "استوديو المظهر (Themes)" : "Theme Studio"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/audit`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{locale === "ar" ? "سجل العمليات (Audit Log)" : "Audit Log"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/settings`}
                    className="flex min-h-[38px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200 no-underline hover:bg-white/10 hover:text-white"
                  >
                    <span>{dict.admin.settings.title}</span>
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </nav>

        {/* Sidebar Footer with Help and Logout */}
        <div className="space-y-1 border-t border-purple-400/20 p-4">
          <Link
            href={`/${locale}/about`}
            className="flex min-h-[44px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-200/90 no-underline transition-colors hover:bg-white/10 hover:text-white"
          >
            <svg className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{locale === "ar" ? "المساعدة والدعم" : "Help Support"}</span>
          </Link>
          <SignOutButton label={signOutLabel} locale={locale} />
        </div>
      </aside>

      {/* Main App Container */}
      <div className="flex min-w-0 flex-1 flex-col lg:ps-64">
        {/* Top Header Bar from LearnX screenshot */}
        <header className="sticky top-0 z-30 border-b border-purple-100 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            {/* Mobile menu + brand (the sidebar only shows from lg) */}
            <div className="flex items-center gap-2 lg:hidden">
              <MobileMenu
                locale={locale}
                items={nav}
                sections={
                  isAdmin
                    ? [
                        {
                          title: dict.admin.title,
                          items: [
                            { href: `/${locale}/admin`, label: dict.admin.title },
                            {
                              href: `/${locale}/admin/users`,
                              label: locale === "ar" ? "المستخدمين والأدوار" : "Users",
                            },
                            {
                              href: `/${locale}/admin/courses`,
                              label: locale === "ar" ? "المواد الدراسية" : "Courses",
                            },
                            {
                              href: `/${locale}/admin/catalog`,
                              label: locale === "ar" ? "الجامعات والمسارات" : "Catalog",
                            },
                            { href: `/${locale}/admin/reviews`, label: locale === "ar" ? "مراجعة المواد" : "Reviews" },
                            {
                              href: `/${locale}/admin/revisions`,
                              label: locale === "ar" ? "مراجعة الدروس" : "Revisions",
                            },
                            { href: `/${locale}/admin/payments`, label: dict.admin.payments.title },
                            { href: `/${locale}/admin/products`, label: dict.admin.products.title },
                            { href: `/${locale}/admin/codes`, label: dict.admin.codes.title },
                            { href: `/${locale}/admin/activate`, label: dict.admin.manualActivate.title },
                            {
                              href: `/${locale}/admin/reports/revenue`,
                              label: locale === "ar" ? "التقارير والأرباح" : "Reports",
                            },
                            { href: `/${locale}/admin/broadcast`, label: locale === "ar" ? "إشعار عام" : "Broadcast" },
                            { href: `/${locale}/admin/themes`, label: locale === "ar" ? "المظهر" : "Themes" },
                            { href: `/${locale}/admin/audit`, label: locale === "ar" ? "سجل العمليات" : "Audit" },
                            { href: `/${locale}/admin/settings`, label: dict.admin.settings.title },
                          ],
                        },
                      ]
                    : []
                }
                footer={<SignOutButton label={signOutLabel} locale={locale} />}
              />
              <Logo size={28} />
            </div>

            {/* Pill Search Bar (Center / Left) */}
            <div className="hidden max-w-md flex-1 items-center sm:flex">
              <div className="relative w-full">
                <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-4 text-purple-400">
                  <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </span>
                <input
                  type="search"
                  placeholder={locale === "ar" ? "ابحث عن الدورات، الدروس، أو المواد..." : "Search courses, lessons..."}
                  className="w-full rounded-full border border-purple-100 bg-[#f7f5fa] py-2 ps-10 pe-4 text-xs font-medium text-purple-950 placeholder-purple-400 transition-colors focus:border-purple-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Controls (Language Pill + Notification Bell + User Profile) */}
            <div className="ms-auto flex items-center gap-3">
              {/* Language Switcher Pill */}
              <Link
                href={`/${otherLocale}/app`}
                className="flex items-center gap-1.5 rounded-full border border-purple-200 bg-white px-3 py-1.5 text-xs font-bold text-purple-900 no-underline shadow-xs transition-colors hover:bg-purple-50"
              >
                <span>{locale === "ar" ? "🇺🇸 ENG" : "🇸🇦 AR"}</span>
              </Link>

              {/* Notification Bell (T-013) */}
              <NotificationBell locale={locale} />

              {/* User Avatar & Name */}
              <div className="flex items-center gap-2.5 ps-2">
                <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-tr from-purple-700 to-fuchsia-600 text-xs font-black text-white shadow-xs">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden flex-col text-start md:flex">
                  <span className="text-xs font-bold text-purple-950">{user.name}</span>
                  <span className="text-[10px] font-semibold text-purple-400">
                    {isAdmin
                      ? locale === "ar"
                        ? "مدير النظام"
                        : "Administrator"
                      : locale === "ar"
                        ? "طالب"
                        : "Student"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
