import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/engagement/NotificationBell";
import { SignOutButton } from "./SignOutButton";

export function AppShell({ dict, locale, user, nav, isAdmin, children }: AppShellProps) {
  const signOutLabel = (dict.app as { signOut?: string })?.signOut ?? (locale === "ar" ? "تسجيل خروج" : "Logout");
  const adminTitle = (dict.admin as { title?: string })?.title ?? "Admin";
  const adminUsers = (dict.admin as { users?: string })?.users ?? "Users";
  const adminReviews = (dict.admin as { reviews?: { nav?: string } })?.reviews?.nav ?? "Reviews";
  const adminCourses = (dict.admin as { courses?: { nav?: string } })?.courses?.nav ?? "Courses";
  const adminCatalog = (dict.admin as { catalog?: { nav?: string } })?.catalog?.nav ?? "Catalog";

  return (
    <div className="bg-surface-2 flex min-h-screen">
      {/* Desktop App Sidebar (Dark Purple from images) */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col bg-[#581c87] text-white shadow-xl lg:flex">
        {/* Brand header */}
        <div className="flex h-20 items-center gap-3 px-6">
          <Logo size={36} />
          <div className="flex flex-col">
            <span className="font-display text-xl font-black text-white">{dict.brand}</span>
            <span className="text-[10px] font-bold tracking-widest text-fuchsia-300 uppercase">
              {locale === "ar" ? "لوحة التحكم" : "LearnX"}
            </span>
          </div>
        </div>

        {/* Nav Items */}
        <nav aria-label={dict.nav.main} className="flex-1 overflow-y-auto px-4 py-3">
          <p className="px-3 pb-2 text-[11px] font-extrabold tracking-wider text-purple-200 uppercase">
            {locale === "ar" ? "لوحة التعلم" : "Navigation"}
          </p>
          <ul className="flex flex-col gap-1.5">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.current ? "page" : undefined}
                  className="flex min-h-[44px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline transition-all hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/20 aria-[current=page]:text-white aria-[current=page]:shadow-xs"
                >
                  <span className="size-2 rounded-full bg-fuchsia-400" />
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          {/* Admin Section if Admin */}
          {isAdmin && (
            <div className="mt-6 border-t border-purple-800/60 pt-4">
              <p className="px-3 pb-2 text-[11px] font-extrabold tracking-wider text-fuchsia-300 uppercase">
                {adminTitle}
              </p>
              <ul className="flex flex-col gap-1.5">
                <li>
                  <Link
                    href={`/${locale}/admin/users`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{adminUsers}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/courses`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{adminCourses}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/catalog`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{adminCatalog}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/reviews`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{adminReviews}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/revisions`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{locale === "ar" ? "مراجعة الدروس" : "Lesson Revisions"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/payments`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{dict.admin.payments.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/products`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{dict.admin.products.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/codes`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{dict.admin.codes.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/activate`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{dict.admin.manualActivate.title}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/reports/revenue`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{locale === "ar" ? "التقارير والأرباح" : "Reports & Revenue"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/broadcast`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{locale === "ar" ? "إشعار عام" : "Broadcast"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/themes`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{locale === "ar" ? "استوديو المظهر" : "Theme Studio"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/audit`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{locale === "ar" ? "سجل العمليات" : "Audit Log"}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href={`/${locale}/admin/settings`}
                    className="flex min-h-[40px] items-center gap-3 rounded-full px-4 text-xs font-bold text-purple-100 no-underline hover:bg-white/10"
                  >
                    <span>{dict.admin.settings.title}</span>
                  </Link>
                </li>
              </ul>
            </div>
          )}
        </nav>

        {/* Sidebar Footer with Sign Out */}
        <div className="border-t border-purple-800/60 p-4">
          <SignOutButton label={signOutLabel} locale={locale} />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:ps-64">
        {/* Top Header */}
        <header className="border-line bg-surface sticky top-0 z-30 border-b px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            {/* Mobile Title */}
            <div className="flex items-center gap-2 lg:hidden">
              <Logo size={28} />
              <span className="font-display text-ink text-base font-extrabold">{dict.brand}</span>
            </div>

            {/* User Profile Chip */}
            <div className="ms-auto flex items-center gap-3">
              <NotificationBell locale={locale} />
              <div className="text-end">
                <span className="text-ink block text-xs font-bold">{user.name}</span>
                <span className="text-muted block text-[11px]">{user.email}</span>
              </div>
              <div className="flex size-9 items-center justify-center rounded-full bg-purple-100 text-xs font-bold text-purple-900">
                {user.name.charAt(0).toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
