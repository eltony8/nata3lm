import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "./Logo";

export function Header({ dict, links, alternateHref, signInHref, locale, userSlot }: HeaderProps) {
  return (
    <header className="border-line bg-surface border-b">
      <a
        href="#main"
        className="bg-primary text-primary-ink sr-only rounded-[var(--radius-control)] px-4 py-2 focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50"
      >
        {dict.nav.skipToContent}
      </a>
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={`/${locale}`} className="text-ink flex items-center gap-2.5 no-underline">
          <Logo />
          <span className="font-display text-2xl font-extrabold">{dict.brand}</span>
        </Link>

        <nav aria-label={dict.nav.main} className="hidden md:block">
          <ul className="flex gap-1.5">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={link.current ? "page" : undefined}
                  className="text-ink hover:bg-surface-2 aria-[current=page]:bg-primary-soft inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-3.5 font-medium no-underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={`/${locale}/search`}
            aria-label={dict.nav.search}
            className="border-line text-muted hover:text-ink hover:bg-surface-2 flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border no-underline"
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
          <Link
            href={alternateHref}
            hrefLang={locale === "ar" ? "en" : "ar"}
            aria-label={dict.nav.switchLanguageLabel}
            className="border-line text-muted hidden min-h-11 items-center rounded-[var(--radius-control)] border px-3 text-sm no-underline sm:inline-flex"
          >
            {dict.nav.switchLanguage}
          </Link>
          {userSlot ?? (
            <Link
              href={signInHref}
              className="bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-bold no-underline"
            >
              {dict.nav.signIn}
            </Link>
          )}
          <details className="group relative md:hidden">
            <summary
              aria-label={dict.nav.openMenu}
              className="border-line flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-[var(--radius-control)] border [&::-webkit-details-marker]:hidden"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </summary>
            <nav
              aria-label={dict.nav.main}
              className="border-line bg-surface absolute end-0 top-13 z-40 w-60 rounded-[var(--radius-card)] border p-2 shadow-lg"
            >
              <ul className="flex flex-col">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-ink hover:bg-surface-2 flex min-h-11 items-center rounded-[var(--radius-control)] px-3 no-underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={`/${locale}/search`}
                    className="text-ink hover:bg-surface-2 flex min-h-11 items-center rounded-[var(--radius-control)] px-3 no-underline"
                  >
                    {dict.nav.search}
                  </Link>
                </li>
                <li className="border-line mt-1 border-t pt-1">
                  <Link
                    href={alternateHref}
                    hrefLang={locale === "ar" ? "en" : "ar"}
                    className="text-muted hover:bg-surface-2 flex min-h-11 items-center rounded-[var(--radius-control)] px-3 no-underline"
                  >
                    {dict.nav.switchLanguage}
                  </Link>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
