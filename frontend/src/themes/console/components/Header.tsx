import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "./Logo";

export function Header({ dict, alternateHref, signInHref, locale, userSlot }: HeaderProps) {
  const navItems = [
    {
      href: `/${locale}/universities`,
      label: dict.nav.universities,
      icon: (
        <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
          />
        </svg>
      ),
    },
    {
      href: `/${locale}/tracks/qudurat`,
      label: dict.nav.qudurat,
      icon: (
        <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
          />
        </svg>
      ),
    },
    {
      href: `/${locale}/tracks/tahsili`,
      label: dict.nav.tahsili,
      icon: (
        <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      href: `/${locale}/about`,
      label: dict.footer.links.about,
      icon: (
        <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
    {
      href: `/${locale}/faq`,
      label: dict.footer.links.faq,
      icon: (
        <svg className="size-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
    },
  ];

  return (
    <>
      {/* Skip link */}
      <a
        href="#main"
        className="bg-primary text-primary-ink sr-only rounded-[var(--radius-control)] px-4 py-2 focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50"
      >
        {dict.nav.skipToContent}
      </a>

      {/* Desktop Start Side Navigation */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col bg-[#581c87] text-white shadow-xl lg:flex">
        {/* Brand header */}
        <div className="flex h-20 items-center gap-3 px-6">
          <Logo size={36} />
          <div className="flex flex-col">
            <span className="font-display text-xl font-black tracking-tight text-white">{dict.brand}</span>
            <span className="text-[10px] font-bold tracking-widest text-fuchsia-300 uppercase">
              {locale === "ar" ? "كونسول" : "LearnX"}
            </span>
          </div>
        </div>

        {/* Main Navigation with Pill Styling */}
        <nav aria-label={dict.nav.main} className="flex-1 overflow-y-auto px-4 py-4">
          <p className="px-3 pb-2 text-[11px] font-extrabold tracking-wider text-purple-200 uppercase">
            {dict.nav.main}
          </p>
          <ul className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex min-h-[46px] items-center gap-3.5 rounded-full px-4 text-xs font-bold text-purple-100 no-underline transition-all hover:bg-white/10 hover:text-white"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Bottom Actions in Sidebar */}
        <div className="border-t border-purple-800/60 p-4">
          <Link
            href={alternateHref}
            hrefLang={locale === "ar" ? "en" : "ar"}
            aria-label={dict.nav.switchLanguageLabel}
            className="flex min-h-[42px] items-center justify-between rounded-full bg-white/10 px-4 text-xs font-bold text-purple-100 no-underline transition-colors hover:bg-white/20 hover:text-white"
          >
            <span>{dict.nav.switchLanguage}</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase">
              {locale === "ar" ? "EN" : "AR"}
            </span>
          </Link>
        </div>
      </aside>

      {/* Top Bar for Desktop and Mobile */}
      <header className="border-line bg-surface/90 sticky top-0 z-30 border-b backdrop-blur-md lg:ps-64">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Mobile Brand / Toggle */}
          <div className="flex items-center gap-3 lg:hidden">
            <details className="group relative">
              <summary
                aria-label={dict.nav.openMenu}
                className="border-line text-ink hover:bg-surface-2 inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-full border [&::-webkit-details-marker]:hidden"
              >
                <svg
                  className="size-5 group-open:hidden"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <svg
                  className="hidden size-5 group-open:block"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </summary>

              {/* Mobile Drawer */}
              <div className="border-line fixed inset-x-4 top-20 z-50 rounded-2xl border bg-[#581c87] p-4 text-white shadow-2xl">
                <nav className="flex flex-col gap-1.5">
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex min-h-[44px] items-center gap-3 rounded-full px-4 text-xs font-bold text-white no-underline hover:bg-white/10"
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  ))}
                  <div className="my-2 border-t border-purple-800" />
                  <Link
                    href={alternateHref}
                    className="flex min-h-[44px] items-center justify-between rounded-full bg-white/10 px-4 text-xs font-bold text-white no-underline"
                  >
                    <span>{dict.nav.switchLanguage}</span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">
                      {locale === "ar" ? "EN" : "AR"}
                    </span>
                  </Link>
                </nav>
              </div>
            </details>

            <Link href={`/${locale}`} className="text-ink flex items-center gap-2 no-underline">
              <Logo size={28} />
              <span className="font-display text-base font-extrabold">{dict.brand}</span>
            </Link>
          </div>

          {/* Center Search Pill */}
          <form
            action={`/${locale}/search`}
            method="get"
            className="border-line bg-surface-2 focus-within:border-primary flex max-w-md flex-1 items-center rounded-full border px-4 py-1 transition-all"
          >
            <svg
              className="text-muted size-4 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              name="q"
              placeholder={dict.catalog.searchPlaceholder}
              aria-label={dict.nav.search}
              suppressHydrationWarning
              className="text-ink placeholder:text-muted h-9 w-full border-none bg-transparent px-3 text-xs focus:outline-hidden"
            />
          </form>

          {/* Profile / Sign In */}
          <div className="flex items-center gap-3">
            {userSlot ?? (
              <Link
                href={signInHref}
                className="bg-primary text-primary-ink inline-flex min-h-[38px] items-center rounded-full px-5 text-xs font-bold no-underline shadow-xs transition-opacity hover:opacity-90"
              >
                {dict.nav.signIn}
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
