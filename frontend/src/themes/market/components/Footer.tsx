import Link from "next/link";
import type { FooterProps } from "../../contracts";
import { Logo } from "./Logo";

export function Footer({ dict, locale, links, year }: FooterProps) {
  // 4 columns of marketplace links
  const catalogLinks = [
    { href: `/${locale}/universities`, label: dict.nav.universities },
    { href: `/${locale}/tracks/qudurat`, label: dict.nav.qudurat },
    { href: `/${locale}/tracks/tahsili`, label: dict.nav.tahsili },
    { href: `/${locale}/search`, label: dict.nav.search },
  ];

  // Divide provided links between Info and Legal
  const infoLinks = links.slice(0, 2);
  const legalLinks = links.slice(2);

  return (
    <footer className="border-line bg-surface mt-auto border-t">
      {/* 4 columns of links */}
      <div className="mx-auto max-w-[1300px] px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand & Marketplace description */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Logo size={32} />
              <span className="font-display text-xl font-extrabold">{dict.brand}</span>
            </div>
            <p className="text-muted max-w-xs text-xs leading-relaxed">{dict.footer.tagline}</p>
            <div className="mt-2">
              <span className="bg-primary-soft text-primary inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                {locale === "ar" ? "تصميم ماركت (Market)" : "Market Theme"}
              </span>
            </div>
          </div>

          {/* Column 2: Catalog & Categories */}
          <div>
            <h4 className="font-display text-ink text-xs font-bold tracking-wider uppercase">
              {dict.catalog.universities}
            </h4>
            <ul className="mt-3 flex flex-col gap-2">
              {catalogLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted hover:text-primary text-xs no-underline transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Platform & Teachers */}
          <div>
            <h4 className="font-display text-ink text-xs font-bold tracking-wider uppercase">
              {locale === "ar" ? "المنصة والتعليم" : "Platform"}
            </h4>
            <ul className="mt-3 flex flex-col gap-2">
              {infoLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted hover:text-primary text-xs no-underline transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Legal & Policies */}
          <div>
            <h4 className="font-display text-ink text-xs font-bold tracking-wider uppercase">
              {locale === "ar" ? "السياسات والخصوصية" : "Legal"}
            </h4>
            <ul className="mt-3 flex flex-col gap-2">
              {legalLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted hover:text-primary text-xs no-underline transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-line border-t py-4">
        <div className="text-muted mx-auto flex max-w-[1300px] flex-wrap items-center justify-between gap-3 px-4 text-xs sm:px-6">
          <p>
            © <bdi>{year}</bdi> {dict.brand} · {dict.footer.rights}
          </p>
          <div className="flex items-center gap-4">
            <span>{locale === "ar" ? "السعودية" : "KSA"} 🇸🇦</span>
            <span aria-hidden="true">·</span>
            <span>{locale === "ar" ? "ريال سعودي" : "SAR"}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
