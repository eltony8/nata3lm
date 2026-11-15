import Link from "next/link";
import type { FooterProps } from "../../contracts";
import { Logo } from "./Logo";

export function Footer({ dict, links, year }: FooterProps) {
  return (
    <footer className="border-line bg-surface mt-auto border-t">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-start justify-between gap-6 px-4 py-10 sm:px-6">
        <div className="flex max-w-sm flex-col gap-2">
          <div className="flex items-center gap-2">
            <Logo size={28} />
            <span className="font-display text-xl font-extrabold">{dict.brand}</span>
          </div>
          <p className="text-muted">{dict.footer.tagline}</p>
        </div>
        <nav aria-label={dict.footer.tagline}>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-muted hover:text-ink inline-flex min-h-11 items-center no-underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="border-line text-muted border-t px-4 py-4 text-center text-sm">
        © <bdi>{year}</bdi> {dict.brand} · {dict.footer.rights}
      </p>
    </footer>
  );
}
