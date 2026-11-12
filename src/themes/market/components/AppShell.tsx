import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/engagement/NotificationBell";
import { SignOutButton } from "./SignOutButton";

export function AppShell({ dict, locale, user, nav, isAdmin, children }: AppShellProps) {
  const signOutLabel = (dict.app as { signOut?: string })?.signOut ?? (locale === "ar" ? "تسجيل خروج" : "Sign out");
  const adminTitle = (dict.admin as { title?: string })?.title ?? "Admin";
  const adminUsers = (dict.admin as { users?: string })?.users ?? "Users";
  const adminReviews = (dict.admin as { reviews?: { nav?: string } })?.reviews?.nav ?? "Reviews";
  const adminCourses = (dict.admin as { courses?: { nav?: string } })?.courses?.nav ?? "Courses";
  const adminCatalog = (dict.admin as { catalog?: { nav?: string } })?.catalog?.nav ?? "Catalog";

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="border-line bg-surface sticky top-0 z-30 border-b shadow-2xs">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={`/${locale}/app`} className="text-ink flex items-center gap-2.5 no-underline">
            <Logo size={30} />
            <span className="font-display text-lg font-extrabold">{dict.brand}</span>
            <span className="text-primary bg-primary-soft rounded-full px-2 py-0.5 text-[10px] font-bold">
              {locale === "ar" ? "لوحة التحكم" : "Dashboard"}
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <NotificationBell locale={locale} />
            <div className="hidden text-end sm:block">
              <span className="text-ink block text-xs font-bold">{user.name}</span>
              <span className="text-muted block text-[11px]">{user.email}</span>
            </div>
            <SignOutButton label={signOutLabel} locale={locale} />
          </div>
        </div>
      </header>

      {/* Main container with desktop sidebar */}
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 items-start">
        {/* Desktop Sidebar (start side) */}
        <aside className="border-line bg-surface-2/30 sticky top-14 hidden h-[calc(100vh-56px)] w-56 shrink-0 flex-col border-e p-3 lg:flex">
          <nav aria-label={dict.nav.main} className="flex-1">
            <ul className="flex flex-col gap-1">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={item.current ? "page" : undefined}
                    className="text-muted hover:text-ink hover:bg-surface aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-xs font-bold no-underline transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}

              {isAdmin && (
                <li className="border-line mt-4 border-t pt-3">
                  <span className="text-muted block px-3 text-[10px] font-bold tracking-wider uppercase">
                    {adminTitle}
                  </span>
                  <div className="mt-1 flex flex-col gap-1">
                    <Link
                      href={`/${locale}/admin/users`}
                      className="text-muted hover:text-ink hover:bg-surface flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-semibold no-underline transition-colors"
                    >
                      {adminUsers}
                    </Link>
                    <Link
                      href={`/${locale}/admin/courses`}
                      className="text-muted hover:text-ink hover:bg-surface flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-semibold no-underline transition-colors"
                    >
                      {adminCourses}
                    </Link>
                    <Link
                      href={`/${locale}/admin/reviews`}
                      className="text-muted hover:text-ink hover:bg-surface flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-semibold no-underline transition-colors"
                    >
                      {adminReviews}
                    </Link>
                    <Link
                      href={`/${locale}/admin/catalog`}
                      className="text-muted hover:text-ink hover:bg-surface flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-semibold no-underline transition-colors"
                    >
                      {adminCatalog}
                    </Link>
                  </div>
                </li>
              )}
            </ul>
          </nav>
        </aside>

        {/* Content area: bottom padding on mobile for tab bar */}
        <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 lg:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Tab Bar (App-like navigation) */}
      <nav
        aria-label={dict.nav.main}
        className="border-line bg-surface fixed start-0 end-0 bottom-0 z-30 flex items-center justify-around border-t py-1 shadow-lg lg:hidden"
      >
        {nav.slice(0, 4).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.current ? "page" : undefined}
            className="text-muted aria-[current=page]:text-primary flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-bold no-underline"
          >
            <span>{item.label}</span>
          </Link>
        ))}
        {isAdmin && (
          <Link
            href={`/${locale}/admin/courses`}
            className="text-muted hover:text-ink flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-bold no-underline"
          >
            <span>{adminTitle}</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
