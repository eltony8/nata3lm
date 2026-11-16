import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";

/** White bar: brand, a subject search (from md), section links, language and sign in. */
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
    <header className="border-line bg-surface/95 sticky top-0 z-40 border-b backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        <Link href={`/${locale}`} className="no-underline" aria-label={dict.brand}>
          <Logo size={34} />
        </Link>

        <nav aria-label={dict.nav.main} className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-ink hover:bg-surface-2 rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold no-underline"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <form action={`/${locale}/search`} role="search" className="ms-auto hidden max-w-sm flex-1 md:block">
          <label className="bg-surface-2 border-line focus-within:border-primary flex items-center gap-2 rounded-[var(--radius-control)] border px-3">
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
            <span className="sr-only">{ar ? "دوّر على مادة" : "Search subjects"}</span>
            <input
              name="q"
              type="search"
              placeholder={ar ? "دوّر على مادة أو كودها" : "Search a subject or its code"}
              className="text-ink placeholder:text-muted min-h-[42px] w-full bg-transparent text-sm outline-none"
            />
          </label>
        </form>

        <div className="ms-auto flex items-center gap-2 md:ms-0">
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
              className="bg-primary text-primary-ink inline-flex min-h-[42px] items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline hover:opacity-90"
            >
              {dict.nav.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
