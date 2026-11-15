import Link from "next/link";
import type { AppShellProps } from "../../contracts";
import { Logo } from "./Logo";
import { NotificationBell } from "@/components/engagement/NotificationBell";
import { SignOutButton } from "./SignOutButton";

export function AppShell({ dict, locale, user, nav, isAdmin, children }: AppShellProps) {
  const signOutLabel = (dict.app as { signOut?: string })?.signOut ?? "Sign out";
  const adminTitle = (dict.admin as { title?: string })?.title ?? "Admin";
  const adminUsers = (dict.admin as { users?: string })?.users ?? "Users";
  const adminReviews = (dict.admin as { reviews?: { nav?: string } })?.reviews?.nav ?? "Reviews";
  const adminCourses = (dict.admin as { courses?: { nav?: string } })?.courses?.nav ?? "Courses";
  const adminCatalog = (dict.admin as { catalog?: { nav?: string } })?.catalog?.nav ?? "Catalog";

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      {/* Top bar */}
      <header className="border-line bg-surface sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href={`/${locale}/app`} className="text-ink flex items-center gap-2.5 no-underline">
            <Logo />
            <span className="font-display text-xl font-extrabold">{dict.brand}</span>
          </Link>

          <div className="flex items-center gap-3">
            <NotificationBell locale={locale} />
            <div className="hidden text-end sm:block">
              <span className="text-ink block text-sm font-bold">{user.name}</span>
              <span className="text-muted block text-xs">{user.email}</span>
            </div>
            <SignOutButton label={signOutLabel} locale={locale} />
          </div>
        </div>
      </header>

      {/* Mobile nav (horizontal scroll strip) */}
      <nav aria-label={dict.nav.main} className="border-line bg-surface overflow-x-auto border-b lg:hidden">
        <ul className="flex min-w-max gap-1 px-4 py-2">
          {nav.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.current ? "page" : undefined}
                className="text-muted hover:text-ink hover:bg-surface-2 aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium whitespace-nowrap no-underline transition-colors"
              >
                {item.label}
              </Link>
            </li>
          ))}
          {isAdmin && (
            <>
              <li>
                <Link
                  href={`/${locale}/admin/users`}
                  className="text-muted hover:text-ink hover:bg-surface-2 inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium whitespace-nowrap no-underline transition-colors"
                >
                  {adminUsers}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/admin/courses`}
                  className="text-muted hover:text-ink hover:bg-surface-2 inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium whitespace-nowrap no-underline transition-colors"
                >
                  {adminCourses}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/admin/reviews`}
                  className="text-muted hover:text-ink hover:bg-surface-2 inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium whitespace-nowrap no-underline transition-colors"
                >
                  {adminReviews}
                </Link>
              </li>
              <li>
                <Link
                  href={`/${locale}/admin/catalog`}
                  className="text-muted hover:text-ink hover:bg-surface-2 inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium whitespace-nowrap no-underline transition-colors"
                >
                  {adminCatalog}
                </Link>
              </li>
            </>
          )}
        </ul>
      </nav>

      {/* Main container with desktop sidebar */}
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 items-start">
        {/* Desktop Sidebar */}
        <aside className="border-line sticky top-16 hidden h-[calc(100vh-64px)] w-60 shrink-0 flex-col border-e p-4 lg:flex">
          <nav aria-label={dict.nav.main} className="flex-1">
            <ul className="flex flex-col gap-1.5">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={item.current ? "page" : undefined}
                    className="text-muted hover:text-ink hover:bg-surface-2 aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {isAdmin && (
                <li className="border-line mt-4 border-t pt-3">
                  <span className="text-muted block px-3 text-xs font-bold tracking-wider uppercase">{adminTitle}</span>
                  <div className="mt-1 flex flex-col gap-1">
                    <Link
                      href={`/${locale}/admin/users`}
                      className="text-muted hover:text-ink hover:bg-surface-2 flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors"
                    >
                      {adminUsers}
                    </Link>
                    <Link
                      href={`/${locale}/admin/courses`}
                      className="text-muted hover:text-ink hover:bg-surface-2 flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors"
                    >
                      {adminCourses}
                    </Link>
                    <Link
                      href={`/${locale}/admin/reviews`}
                      className="text-muted hover:text-ink hover:bg-surface-2 flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors"
                    >
                      {adminReviews}
                    </Link>
                    <Link
                      href={`/${locale}/admin/catalog`}
                      className="text-muted hover:text-ink hover:bg-surface-2 flex min-h-10 items-center rounded-[var(--radius-control)] px-3 text-sm font-medium no-underline transition-colors"
                    >
                      {adminCatalog}
                    </Link>
                  </div>
                </li>
              )}
            </ul>
          </nav>
        </aside>

        {/* Content area */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}
