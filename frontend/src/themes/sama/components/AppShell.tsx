import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { SidebarNav } from "./SidebarNav";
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
    <div className="bg-bg text-ink flex min-h-screen">
      {/* Desktop Nutrigo-Inspired Clean White Sidebar */}
      <aside className="border-line bg-surface text-ink fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e lg:flex">
        {/* Brand Header */}
        <div className="border-line flex h-20 items-center justify-between border-b px-6">
          <Link href={`/${locale}/app`} className="text-ink flex items-center gap-2.5 no-underline">
            <Logo size={34} />
            <div className="flex flex-col text-start">
              <span className="font-display text-ink text-lg font-black tracking-tight">
                {dict.brand}
                <span className="text-lime text-2xl leading-none">.</span>
              </span>
              <span className="text-muted text-[10px] font-bold tracking-wide">
                {isAdmin
                  ? isAr
                    ? "بوابة الإدارة والعمليات"
                    : "Staff Portal"
                  : isAr
                    ? "منصة التعلم الذكي"
                    : "Learning Hub"}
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
            variant="nutrigo"
          />
        </nav>

        {/* Warm Amber Quick Action Card & Clean Logout Footer */}
        <div className="border-line space-y-3 border-t p-4">
          <div className="from-signal-soft via-signal/60 to-signal border-signal/40 rounded-2xl border bg-gradient-to-br p-3.5 text-start shadow-xs">
            <p className="text-signal-ink text-xs font-black">
              {isAdmin
                ? isAr
                  ? "تحتاج مساعدة سريعة؟"
                  : "Need quick support?"
                : isAr
                  ? "ابدأ رحلة التفوق اليوم!"
                  : "Boost your study plan!"}
            </p>
            <p className="text-signal-ink/80 mt-0.5 text-[11px] leading-snug font-medium">
              {isAdmin
                ? isAr
                  ? "تذاكر الطلاب والدعم الفني جاهزة للمتابعة."
                  : "Student tickets and support inbox await."
                : isAr
                  ? "استكشف المواد والملخصات التفاعلية الآن."
                  : "Explore interactive courses and quizzes."}
            </p>
            <Link
              href={isAdmin ? `/${locale}/admin/support` : `/${locale}/courses`}
              className="bg-lime text-lime-ink mt-2.5 inline-flex items-center justify-center rounded-xl px-3.5 py-1.5 text-[11px] font-extrabold no-underline shadow-xs transition-transform hover:scale-[1.02]"
            >
              {isAdmin ? (isAr ? "افتح الدعم الفني" : "Open Helpdesk") : isAr ? "تصفح المواد" : "Browse Courses"}
            </Link>
          </div>

          <div className="bg-surface-2 flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
            <Link
              href={`/${locale}/about`}
              className="text-muted hover:text-ink flex min-h-[34px] items-center gap-1.5 px-2 text-[11px] font-bold no-underline transition-colors"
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
        {/* Top Header Bar */}
        <header className="border-line bg-bg/90 sticky top-0 z-30 border-b px-4 py-3 backdrop-blur-md sm:px-8">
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
              <label className="border-line bg-surface focus-within:border-primary flex w-full items-center gap-2 rounded-xl border px-3.5 shadow-2xs">
                <svg
                  className="text-muted size-4 shrink-0"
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
                  placeholder={locale === "ar" ? "دوّر على مادة أو كودها..." : "Search courses or codes..."}
                  className="text-ink placeholder:text-muted min-h-[40px] w-full bg-transparent text-sm outline-none"
                />
              </label>
            </form>

            {/* Controls (Language Pill + Notification Bell + User Profile) */}
            <div className="ms-auto flex items-center gap-2.5">
              {/* Language Switcher Pill */}
              <Link
                href={`/${otherLocale}/app`}
                className="border-line bg-surface text-muted hover:text-ink rounded-xl border px-3 py-2 text-xs font-bold no-underline shadow-2xs transition-colors"
              >
                <span>{locale === "ar" ? "English" : "العربية"}</span>
              </Link>

              {/* Notification Bell */}
              <div className="border-line bg-surface rounded-xl border shadow-2xs">
                <NotificationBell locale={locale} />
              </div>

              {/* User Avatar & Name */}
              <div className="border-line bg-surface flex items-center gap-2.5 rounded-xl border px-3 py-1.5 shadow-2xs">
                <div className="bg-lime text-lime-ink flex size-8 items-center justify-center rounded-lg text-xs font-black">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden flex-col text-start md:flex">
                  <span className="text-ink text-xs font-bold">{user.name}</span>
                  <span className="text-muted text-[10px] font-semibold">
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

        {/* Minimal Footer */}
        <footer className="border-line text-muted mt-auto border-t px-4 py-4 text-xs sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
            <span>{isAr ? `جميع الحقوق محفوظة © ${dict.brand}` : `Copyright © ${dict.brand}`}</span>
            <div className="flex items-center gap-4">
              <Link href={`/${locale}/privacy`} className="hover:text-ink no-underline">
                {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
              </Link>
              <Link href={`/${locale}/terms`} className="hover:text-ink no-underline">
                {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
              </Link>
              <Link href={`/${locale}/faq`} className="hover:text-ink no-underline">
                {isAr ? "الأسئلة الشائعة" : "FAQ"}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
