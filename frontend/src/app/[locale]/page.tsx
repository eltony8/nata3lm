import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { siteLinks } from "@/lib/site-links";
import { HeaderUser } from "./header-user";
import { HomeShowcase } from "@/components/site/HomeShowcase";
import { loadHomeSettings } from "@/server/modules/settings/controller/site.queries";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, theme, home] = await Promise.all([getDictionary(locale), getActiveTheme(), loadHomeSettings()]);
  const { Header, Hero, TrackList, CourseCard, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", "")}
        signInHref={links.signIn}
        userSlot={
          <Suspense
            fallback={
              <Link
                href={links.signIn}
                className="bg-primary text-primary-ink inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-bold no-underline"
              >
                {dict.nav.signIn}
              </Link>
            }
          >
            <HeaderUser locale={locale} signInHref={links.signIn} signInLabel={dict.nav.signIn} />
          </Suspense>
        }
      />
      <main id="main" className="flex-1">
        <Hero {...base} primaryHref={links.universities} secondaryHref={links.freeLesson} />
        {home.showTracks && <TrackList {...base} title={dict.tracks.title} items={links.tracks} />}
        {/* Featured subjects, why us, steps, payment, FAQ, final CTA. */}
        <Suspense fallback={null}>
          <HomeShowcase
            base={base}
            CourseCard={CourseCard}
            links={{
              universities: links.universities,
              freeLesson: links.freeLesson,
              signUp: `/${locale}/auth/sign-up`,
            }}
          />
        </Suspense>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
