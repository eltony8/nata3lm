import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "./Logo";

export function Header({ dict, links, alternateHref, signInHref, locale, userSlot }: HeaderProps) {
  // Category bar links for row 2
  const categories = [
    { href: `/${locale}/universities`, label: dict.nav.universities },
    { href: `/${locale}/tracks/qudurat`, label: dict.nav.qudurat },
    { href: `/${locale}/tracks/tahsili`, label: dict.nav.tahsili },
    { href: `/${locale}/search`, label: dict.nav.search },
  ];

  return (
    <header className="border-line bg-surface sticky top-0 z-40 border-b shadow-xs">
      <a
        href="#main"
        className="bg-primary text-primary-ink sr-only rounded-[var(--radius-control)] px-4 py-2 focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50"
      >
        {dict.nav.skipToContent}
      </a>

      {/* Row 1: Logo + Wide Search + Language + Sign In / User */}
      <div className="mx-auto flex max-w-[1300px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Logo */}
        <Link href={`/${locale}`} className="text-ink flex shrink-0 items-center gap-2.5 no-underline">
          <Logo size={36} />
          <div className="flex flex-col">
            <span className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">{dict.brand}</span>
            <span className="text-primary -mt-1 text-[10px] font-bold tracking-widest uppercase">
              {locale === "ar" ? "ماركت" : "Market"}
            </span>
          </div>
        </Link>

        {/* Wide Search Bar (Desktop) */}
        <form
          action={`/${locale}/search`}
          method="get"
          className="border-line bg-surface-2 focus-within:border-primary focus-within:bg-surface hidden max-w-xl min-w-0 flex-1 items-center rounded-[var(--radius-control)] border px-3 transition-all md:flex"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-muted shrink-0"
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
            className="text-ink placeholder:text-muted h-10 w-full border-none bg-transparent px-3 text-sm focus:outline-hidden"
          />
          <button
            type="submit"
            aria-label={dict.nav.search}
            className="bg-primary text-primary-ink -me-1 inline-flex h-8 items-center rounded-[var(--radius-control)] px-3 text-xs font-bold transition-opacity hover:opacity-90"
          >
            {dict.catalog.searchButton}
          </button>
        </form>

        {/* Action buttons (Desktop) */}
        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href={alternateHref}
            hrefLang={locale === "ar" ? "en" : "ar"}
            aria-label={dict.nav.switchLanguageLabel}
            className="border-line text-muted hover:text-ink hover:bg-surface-2 inline-flex min-h-10 items-center rounded-[var(--radius-control)] border px-3 text-xs font-semibold no-underline transition-colors"
          >
            {dict.nav.switchLanguage}
          </Link>
          {userSlot ?? (
            <Link
              href={signInHref}
              className="bg-primary text-primary-ink inline-flex min-h-10 items-center rounded-[var(--radius-control)] px-4 text-xs font-bold no-underline shadow-xs transition-opacity hover:opacity-90"
            >
              {dict.nav.signIn}
            </Link>
          )}
        </div>

        {/* Mobile controls (search link + details menu) */}
        <div className="flex items-center gap-1.5 md:hidden">
          <Link
            href={`/${locale}/search`}
            aria-label={dict.nav.search}
            className="border-line text-muted hover:text-ink hover:bg-surface-2 inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border no-underline"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </Link>

          <details className="group relative">
            <summary
              aria-label={dict.nav.openMenu}
              className="border-line text-muted hover:text-ink hover:bg-surface-2 inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-[var(--radius-control)] border [&::-webkit-details-marker]:hidden"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </summary>

            <nav
              aria-label={dict.nav.main}
              className="border-line bg-surface absolute end-0 top-12 z-50 w-64 rounded-[var(--radius-card)] border p-3 shadow-xl"
            >
              <div className="flex flex-col gap-1">
                <span className="text-muted px-2 py-1 text-[11px] font-bold tracking-wider uppercase">
                  {dict.catalog.universities}
                </span>
                {categories.map((cat) => (
                  <Link
                    key={cat.href}
                    href={cat.href}
                    className="text-ink hover:bg-surface-2 flex min-h-[40px] items-center rounded-[var(--radius-control)] px-3 text-xs font-bold no-underline"
                  >
                    {cat.label}
                  </Link>
                ))}

                <div className="border-line my-1.5 border-t" />

                <span className="text-muted px-2 py-1 text-[11px] font-bold tracking-wider uppercase">
                  {dict.nav.main}
                </span>
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="text-muted hover:text-ink hover:bg-surface-2 flex min-h-[40px] items-center rounded-[var(--radius-control)] px-3 text-xs font-medium no-underline"
                  >
                    {link.label}
                  </Link>
                ))}

                <div className="border-line mt-2 flex flex-col gap-2 border-t pt-2">
                  <Link
                    href={alternateHref}
                    hrefLang={locale === "ar" ? "en" : "ar"}
                    aria-label={dict.nav.switchLanguageLabel}
                    className="border-line text-ink hover:bg-surface-2 flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] border text-xs font-semibold no-underline"
                  >
                    {dict.nav.switchLanguage}
                  </Link>
                  {userSlot ?? (
                    <Link
                      href={signInHref}
                      className="bg-primary text-primary-ink flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] text-xs font-bold no-underline"
                    >
                      {dict.nav.signIn}
                    </Link>
                  )}
                </div>
              </div>
            </nav>
          </details>
        </div>
      </div>

      {/* Row 2: Category Bar (Desktop) */}
      <nav aria-label={dict.catalog.universities} className="border-line bg-surface-2/70 hidden border-t md:block">
        <div className="mx-auto flex max-w-[1300px] items-center justify-between px-4 sm:px-6">
          <ul className="flex items-center gap-1 py-1.5">
            {categories.map((cat) => (
              <li key={cat.href}>
                <Link
                  href={cat.href}
                  className="text-ink hover:text-primary hover:bg-surface inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-bold no-underline transition-colors"
                >
                  {cat.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="flex items-center gap-1 py-1.5">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={link.current ? "page" : undefined}
                  className="text-muted hover:text-ink hover:bg-surface aria-[current=page]:text-primary inline-flex min-h-9 items-center rounded-[var(--radius-control)] px-3 text-xs font-medium no-underline transition-colors"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}
