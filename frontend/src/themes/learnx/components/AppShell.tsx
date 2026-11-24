import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { SidebarNav } from "../../sama/components/SidebarNav";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/engagement/NotificationBell";
import { SignOutButton } from "./SignOutButton";
import { MobileMenu } from "./MobileMenu";

export function AppShell({ dict, locale, user, nav, isAdmin, children }: AppShellProps) {
  const signOutLabel = (dict.app as { signOut?: string })?.signOut ?? (locale === "ar" ? "تسجيل خروج" : "Logout");
  const otherLocale = locale === "ar" ? "en" : "ar";
  const isAr = locale === "ar";

  const adminMobileSections = isAdmin
    ? [
        {
          title: isAr ? "التحليلات والمتابعة" : "Analytics & Overview",
          items: [
            { href: `/${locale}/admin`, label: isAr ? "لوحة القيادة" : "Dashboard" },
            { href: `/${locale}/admin/reports/revenue`, label: isAr ? "التقارير والأرباح" : "Revenue & Reports" },
            { href: `/${locale}/admin/audit`, label: isAr ? "سجل العمليات" : "Audit Trail" },
          ],
        },
        {
          title: isAr ? "الشؤون الأكاديمية والمناهج" : "Academics & Content",
          items: [
            { href: `/${locale}/admin/courses`, label: isAr ? "المواد الدراسية" : "Courses" },
            { href: `/${locale}/admin/catalog`, label: isAr ? "الجامعات والمسارات" : "Universities" },
            { href: `/${locale}/admin/reviews`, label: isAr ? "مراجعة المواد" : "Reviews" },
            { href: `/${locale}/admin/revisions`, label: isAr ? "مراجعة الدروس" : "Revisions" },
            { href: `/${locale}/admin/submissions`, label: isAr ? "رصد الواجبات والتصحيح" : "Grading" },
          ],
        },
        {
          title: isAr ? "المستخدمون والعمليات" : "Users & Operations",
          items: [
            { href: `/${locale}/admin/users`, label: isAr ? "المستخدمين والأدوار" : "Users & Roles" },
            { href: `/${locale}/admin/support`, label: isAr ? "مركز الدعم والمحادثات" : "Support Helpdesk" },
            { href: `/${locale}/admin/activate`, label: isAr ? "التفعيل اليدوي" : "Manual Activation" },
            { href: `/${locale}/admin/broadcast`, label: isAr ? "إرسال إشعار عام" : "Broadcast" },
          ],
        },
        {
          title: isAr ? "المالية والمبيعات" : "Finance & Commerce",
          items: [
            {
              href: `/${locale}/admin/payments`,
              label:
                (dict.admin as { payments?: { title?: string } })?.payments?.title ?? (isAr ? "المدفوعات" : "Payments"),
            },
            {
              href: `/${locale}/admin/products`,
              label:
                (dict.admin as { products?: { title?: string } })?.products?.title ?? (isAr ? "المنتجات" : "Products"),
            },
            {
              href: `/${locale}/admin/codes`,
              label: (dict.admin as { codes?: { title?: string } })?.codes?.title ?? (isAr ? "الأكواد" : "Codes"),
            },
            { href: `/${locale}/admin/resellers`, label: isAr ? "المكتبات وموزعو الكروت" : "Campus Resellers" },
          ],
        },
        {
          title: isAr ? "النظام والمظهر" : "System & Settings",
          items: [
            { href: `/${locale}/admin/themes`, label: isAr ? "استوديو المظهر (Themes)" : "Themes" },
            {
              href: `/${locale}/admin/settings`,
              label:
                (dict.admin as { settings?: { title?: string } })?.settings?.title ?? (isAr ? "الإعدادات" : "Settings"),
            },
          ],
        },
      ]
    : [];

  return (
    <div className="flex min-h-screen bg-[#f8f6fc] text-[#1e1035]">
      {/* Desktop LearnX Modern Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-purple-500/15 bg-gradient-to-b from-[#2e0854] via-[#240643] to-[#1a0432] text-white shadow-2xl lg:flex">
        {/* Brand Header */}
        <div className="flex h-20 items-center justify-between border-b border-purple-500/20 bg-black/15 px-6">
          <Link href={`/${locale}/app`} className="flex items-center gap-2.5 text-white no-underline">
            <Logo size={34} />
            <div className="flex flex-col text-start">
              <span className="font-display text-lg font-black tracking-tight text-white">
                {dict.brand}
                <span className="text-amber-400">.</span>
              </span>
              <span className="text-[9px] font-bold tracking-widest text-fuchsia-300 uppercase">
                {isAdmin ? (isAr ? "بوابة الإدارة والعمليات" : "Staff Portal") : isAr ? "منصة التعلم الذكي" : "LearnX"}
              </span>
            </div>
          </Link>
        </div>

        {/* Categorized and Styled Navigation List */}
        <nav aria-label={dict.nav.main} className="flex-1 scrollbar-thin overflow-y-auto px-4 py-5">
          <SidebarNav
            locale={locale}
            mainItems={nav.map(({ href, label }) => ({ href, label }))}
            isAdmin={isAdmin}
            dict={dict as Record<string, unknown>}
            variant="purple"
          />
        </nav>

        {/* Staff/User Profile Card */}
        <div className="space-y-3 border-t border-purple-500/20 bg-black/25 p-4">
          <div className="flex items-center gap-3 px-1">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/20 text-sm font-black text-fuchsia-300 shadow-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="min-w-0 flex-1 text-start">
              <p className="truncate text-xs font-black text-white">{user?.name || (isAr ? "المستخدم" : "User")}</p>
              <p className="truncate text-[10px] font-medium text-fuchsia-300/80">
                {isAdmin
                  ? isAr
                    ? "مدير النظام · Admin"
                    : "System Administrator"
                  : isAr
                    ? "طالب · Student"
                    : "Active Student"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 border-t border-purple-500/20 pt-2">
            <Link
              href={`/${locale}/about`}
              className="flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg text-[11px] font-bold text-white/70 no-underline transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <svg className="size-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{isAr ? "المساعدة" : "Help"}</span>
            </Link>
            <SignOutButton label={signOutLabel} locale={locale} />
          </div>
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
                sections={adminMobileSections}
                footer={<SignOutButton label={signOutLabel} locale={locale} />}
              />
              <Logo size={28} />
            </div>

            {/* Subject search (opens the search page) */}
            <form action={`/${locale}/search`} role="search" className="hidden max-w-md flex-1 sm:flex">
              <label className="flex w-full items-center gap-2 rounded-full border border-purple-200 bg-[#f4f0fa] px-4 py-1.5 focus-within:border-purple-600 focus-within:bg-white">
                <svg
                  className="size-4 shrink-0 text-purple-700"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="sr-only">{locale === "ar" ? "دوّر على مادة" : "Search subjects"}</span>
                <input
                  name="q"
                  type="search"
                  placeholder={locale === "ar" ? "دوّر على مادة أو كودها" : "Search a subject or its code"}
                  className="min-h-[36px] w-full bg-transparent text-sm text-purple-950 outline-none placeholder:text-purple-700/60"
                />
              </label>
            </form>

            {/* Controls (Language Pill + Notification Bell + User Profile) */}
            <div className="ms-auto flex items-center gap-3">
              {/* Language Switcher Pill */}
              <Link
                href={`/${otherLocale}/app`}
                className="flex items-center gap-1 rounded-full border border-purple-200 bg-white px-3 py-1.5 text-xs font-bold text-purple-900 no-underline shadow-2xs hover:bg-purple-50"
              >
                <span>{locale === "ar" ? "English" : "العربية"}</span>
              </Link>

              {/* Notification Bell (T-013) */}
              <NotificationBell locale={locale} />

              {/* User Avatar & Name */}
              <div className="flex items-center gap-2.5 ps-2">
                <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-tr from-purple-700 to-indigo-600 text-xs font-black text-white shadow-xs">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden flex-col text-start md:flex">
                  <span className="text-xs font-bold text-purple-950">{user.name}</span>
                  <span className="text-[10px] font-semibold text-purple-800/80">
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
