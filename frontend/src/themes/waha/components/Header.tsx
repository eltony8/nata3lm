import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "../../sama/components/Logo";
import { MobileMenu } from "../../sama/components/MobileMenu";

/** Mint bar that flows into the hero: brand, a white search field, links, language and sign in. */
export function Header({ dict, alternateHref, signInHref, locale, userSlot }: HeaderProps) {
  const ar = locale === "ar";
  const otherLocaleLabel = ar ? "English" : "العربية";
  const links = [
    { href: `/${locale}/courses`, label: ar ? "كل المواد" : "All subjects" },
    { href: `/${locale}/universities`, label: dict.nav.universities },
    { href: `/${locale}/tracks/qudurat`, label: dict.nav.qudurat },
    { href: `/${locale}/tracks/tahsili`, label: dict.nav.tahsili },
  ];

  return (
    <header className="waha-header bg-surface-2 sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:h-20 lg:px-8">
        <Link href={`/${locale}`} className="waha-logo no-underline" aria-label={dict.brand}>
          <Logo size={34} />
        </Link>

        <form action={`/${locale}/search`} role="search" className="waha-search hidden max-w-xs flex-1 md:block">
          <label className="bg-surface border-line focus-within:outline-primary flex items-center gap-2 rounded-[var(--radius-control)] border px-3 focus-within:outline-2">
            <svg
              className="text-muted size-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <span className="sr-only">{ar ? "ابحث عن مادة" : "Search subjects"}</span>
            <input
              name="q"
              type="search"
              placeholder={ar ? "ابحث عن مادة" : "Search subjects"}
              className="text-ink placeholder:text-muted min-h-11 w-full bg-transparent text-sm outline-none"
            />
          </label>
        </form>

        <nav aria-label={dict.nav.main} className="ms-auto hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="waha-link text-ink hover:text-primary px-3 py-2 text-sm font-semibold no-underline"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          <MobileMenu
            locale={locale}
            className="lg:hidden"
            items={[
              ...links,
              { href: `/${locale}/search`, label: ar ? "بحث" : "Search" },
              { href: alternateHref, label: otherLocaleLabel },
            ]}
          />
          <Link
            href={alternateHref}
            className="text-muted hover:text-ink hidden px-2 text-sm font-semibold no-underline sm:inline"
          >
            {otherLocaleLabel}
          </Link>
          {userSlot ?? (
            <Link
              href={signInHref}
              className="shine bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
            >
              {dict.nav.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
