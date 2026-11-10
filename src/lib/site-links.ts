import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

/**
 * Site-wide URLs in one place. Routes that don't exist yet (catalog in S3, auth in S2) point
 * to their final paths; they show the 404 page until their sprint lands.
 */
export function siteLinks(locale: Locale, dict: Dictionary) {
  const p = (path: string) => `/${locale}${path}`;
  const trackHref: Record<string, string> = {
    university: p("/universities"),
    qudurat: p("/tracks/qudurat"),
    tahsili: p("/tracks/tahsili"),
  };
  return {
    universities: p("/universities"),
    freeLesson: p("/courses?free=1"),
    signIn: p("/auth/sign-in"),
    alternate: (target: Locale, path: string) => `/${target}${path}`,
    nav: [
      { href: p("/universities"), label: dict.nav.universities },
      { href: p("/tracks/qudurat"), label: dict.nav.qudurat },
      { href: p("/tracks/tahsili"), label: dict.nav.tahsili },
      { href: p("/teachers"), label: dict.nav.teachers },
    ],
    tracks: dict.tracks.items.map((t) => ({ ...t, href: trackHref[t.id] ?? p("/") })),
    footer: [
      { href: p("/about"), label: dict.footer.links.about },
      { href: p("/faq"), label: dict.footer.links.faq },
      { href: p("/terms"), label: dict.footer.links.terms },
      { href: p("/privacy"), label: dict.footer.links.privacy },
      { href: p("/refund-policy"), label: dict.footer.links.refund },
    ],
  };
}
