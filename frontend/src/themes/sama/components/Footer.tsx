import Link from "next/link";
import type { FooterProps } from "../../contracts";
import { Logo } from "./Logo";

export function Footer({ dict, links, year, locale }: FooterProps) {
  const ar = locale === "ar";
  return (
    <footer className="bg-deep text-deep-ink mt-auto">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <Logo size={34} inverted />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">{dict.footer.tagline}</p>
        </div>
        <nav aria-label={ar ? "روابط" : "Links"}>
          <h2 className="mb-3 text-sm font-bold">{ar ? "المنصة" : "Platform"}</h2>
          <ul className="grid gap-2 text-sm">
            {[
              { href: `/${locale}/courses`, label: ar ? "كل المواد" : "All subjects" },
              { href: `/${locale}/universities`, label: dict.nav.universities },
              { href: `/${locale}/tracks/qudurat`, label: dict.nav.qudurat },
              { href: `/${locale}/tracks/tahsili`, label: dict.nav.tahsili },
            ].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-white/75 no-underline hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={dict.footer.tagline}>
          <h2 className="mb-3 text-sm font-bold">{ar ? "عن نتعلم" : "About"}</h2>
          <ul className="grid gap-2 text-sm">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-white/75 no-underline hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/60 sm:px-6 lg:px-8">
          © {year} {dict.brand}. {dict.footer.rights}.
        </p>
      </div>
    </footer>
  );
}
