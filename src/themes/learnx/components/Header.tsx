import Link from "next/link";
import type { HeaderProps } from "../../contracts";
import { Logo } from "./Logo";

export function Header({ dict, alternateHref, signInHref, locale, userSlot }: HeaderProps) {
  const otherLocaleLabel = locale === "ar" ? "English" : "العربية";

  return (
    <header className="sticky top-0 z-40 border-b border-purple-100/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href={`/${locale}`} className="flex items-center gap-2.5 text-purple-950 no-underline">
          <Logo size={36} />
        </Link>

        {/* Navigation links (Pills) */}
        <nav aria-label={dict.nav.main} className="hidden items-center gap-1.5 md:flex">
          <Link
            href={`/${locale}/universities`}
            className="rounded-full px-4 py-2 text-xs font-bold text-purple-900/80 no-underline transition-colors hover:bg-purple-50 hover:text-purple-950"
          >
            {dict.nav.universities}
          </Link>
          <Link
            href={`/${locale}/tracks/qudurat`}
            className="rounded-full px-4 py-2 text-xs font-bold text-purple-900/80 no-underline transition-colors hover:bg-purple-50 hover:text-purple-950"
          >
            {dict.nav.qudurat}
          </Link>
          <Link
            href={`/${locale}/tracks/tahsili`}
            className="rounded-full px-4 py-2 text-xs font-bold text-purple-900/80 no-underline transition-colors hover:bg-purple-50 hover:text-purple-950"
          >
            {dict.nav.tahsili}
          </Link>
          <Link
            href={`/${locale}/about`}
            className="rounded-full px-4 py-2 text-xs font-bold text-purple-900/80 no-underline transition-colors hover:bg-purple-50 hover:text-purple-950"
          >
            {dict.footer.links.about}
          </Link>
        </nav>

        {/* Actions & Language */}
        <div className="flex items-center gap-2.5">
          <Link
            href={alternateHref}
            className="flex items-center gap-1 rounded-full border border-purple-200 bg-white px-3 py-1.5 text-xs font-bold text-purple-900 no-underline shadow-2xs transition-colors hover:bg-purple-50"
          >
            <span>{otherLocaleLabel}</span>
          </Link>

          {userSlot ? (
            userSlot
          ) : (
            <Link
              href={signInHref}
              className="rounded-full bg-gradient-to-r from-purple-700 to-fuchsia-700 px-5 py-2.5 text-xs font-bold text-white no-underline shadow-xs transition-all hover:from-purple-800 hover:to-fuchsia-800"
            >
              {dict.nav.signIn}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
