import Link from "next/link";
import type { FooterProps } from "../../contracts";

export function Footer({ dict, links, year }: FooterProps) {
  return (
    <footer className="border-line bg-surface border-t px-4 py-8 text-xs sm:px-6 lg:ps-72 lg:pe-8">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="text-muted text-center sm:text-start">
          <p>
            © {year} {dict.brand}. {dict.footer.rights}.
          </p>
        </div>

        <nav aria-label={dict.footer.tagline} className="flex flex-wrap items-center justify-center gap-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted hover:text-primary no-underline transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
