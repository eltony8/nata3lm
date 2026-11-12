import Link from "next/link";
import type { FooterProps } from "../../contracts";

export function Footer({ dict, links, year }: FooterProps) {
  return (
    <footer className="border-t border-purple-100 bg-white px-4 py-8 text-xs text-purple-900/70 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="text-center sm:text-start">
          <p>
            © {year} {dict.brand}. {dict.footer.rights}.
          </p>
        </div>

        <nav aria-label={dict.footer.tagline} className="flex flex-wrap items-center justify-center gap-5">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-purple-800/80 no-underline transition-colors hover:text-purple-950"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
