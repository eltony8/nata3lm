import Link from "next/link";
import type { ReactNode } from "react";
import { loadSiteSettings } from "@/server/modules/settings/controller/site.queries";
import type { FooterProps } from "../../contracts";
import { Logo } from "../../sama/components/Logo";

const icon = (children: ReactNode) => (
  <svg
    className="size-5"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const ICONS = {
  whatsapp: icon(<path d="M21 12a9 9 0 0 1-13.2 8L3 21l1.1-4.6A9 9 0 1 1 21 12z" />),
  instagram: icon(
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17 7h.01" />
    </>,
  ),
  x: icon(<path d="m4 4 16 16M20 4 4 20" />),
  tiktok: icon(<path d="M14 3v12a4 4 0 1 1-4-4M14 3c.4 3 2.4 5 6 5" />),
  youtube: icon(
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10.5 9.5 4 2.5-4 2.5z" />
    </>,
  ),
  telegram: icon(<path d="M21 4 3 11l6 2.5M21 4l-3 16-9-6.5M21 4 9 13.5V19l3-3" />),
};

/** Deep green footer with a curved top, drifting shapes, contact links from the admin's site settings. */
export async function Footer({ dict, links, year, locale }: FooterProps) {
  const ar = locale === "ar";
  const s = await loadSiteSettings();
  const social = [
    { key: "whatsapp", label: "WhatsApp", href: s.whatsapp ? `https://wa.me/${s.whatsapp}` : "" },
    { key: "telegram", label: "Telegram", href: s.telegram },
    { key: "instagram", label: "Instagram", href: s.instagram },
    { key: "x", label: "X", href: s.x },
    { key: "tiktok", label: "TikTok", href: s.tiktok },
    { key: "youtube", label: "YouTube", href: s.youtube },
  ].filter((l) => l.href) as { key: keyof typeof ICONS; label: string; href: string }[];
  const platform = [
    { href: `/${locale}/courses`, label: ar ? "كل المواد" : "All subjects" },
    { href: `/${locale}/universities`, label: dict.nav.universities },
    { href: `/${locale}/tracks/qudurat`, label: dict.nav.qudurat },
    { href: `/${locale}/tracks/tahsili`, label: dict.nav.tahsili },
  ];
  const column = (title: string, items: { href: string; label: string }[]) => (
    <nav aria-label={title}>
      <h2 className="text-signal mb-4 text-sm font-black">{title}</h2>
      <ul className="grid gap-1 text-sm">
        {items.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="waha-footer-link inline-flex min-h-9 items-center text-white/80 no-underline"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <footer className="text-deep-ink relative mt-auto">
      <svg
        className="text-deep block h-10 w-full sm:h-16"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 80V36c240-34 480-40 720-20s480 34 720 4v60Z" fill="currentColor" />
      </svg>
      <div className="bg-deep relative overflow-hidden">
        <span
          className="waha-float bg-primary absolute -start-10 top-10 size-28 rounded-full opacity-50"
          aria-hidden="true"
        />
        <span
          className="waha-float-slow bg-signal absolute -end-8 bottom-16 h-14 w-28 rounded-b-full"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pt-8 pb-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.5fr_1fr_1fr] lg:px-8">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo size={38} inverted />
            <p className="mt-4 max-w-sm leading-relaxed text-white/75">
              {(ar ? s.footerDescAr : s.footerDescEn) || dict.footer.tagline}
            </p>
            {social.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2">
                {social.map((l) => (
                  <li key={l.key}>
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={l.label}
                      className="waha-social grid size-11 place-items-center rounded-full border border-white/25 text-white"
                    >
                      {ICONS[l.key]}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-col gap-1.5 text-sm text-white/85">
              {s.phone && (
                <a href={`tel:${s.phone}`} dir="ltr" className="inline-flex w-fit items-center gap-2 hover:text-white">
                  📞 {s.phone}
                </a>
              )}
              {s.supportEmail && (
                <a
                  href={`mailto:${s.supportEmail}`}
                  dir="ltr"
                  className="inline-flex w-fit items-center gap-2 hover:text-white"
                >
                  ✉️ {s.supportEmail}
                </a>
              )}
            </div>
          </div>
          {column(ar ? "المنصة" : "Platform", platform)}
          {column(ar ? "عن نتعلم" : "About", links)}
        </div>
        <div className="relative border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-white/65 sm:px-6 lg:px-8">
            <p>
              © {year} {dict.brand}. {dict.footer.rights}.
            </p>
            <a
              href="#main"
              className="waha-footer-link inline-flex min-h-9 items-center font-bold text-white no-underline"
            >
              {ar ? "ارجع لأعلى ↑" : "Back to top ↑"}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
