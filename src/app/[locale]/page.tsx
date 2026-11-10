import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { siteLinks } from "@/lib/site-links";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { Header, Hero, TrackList, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", "")}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1">
        <Hero {...base} primaryHref={links.universities} secondaryHref={links.freeLesson} />
        <TrackList {...base} title={dict.tracks.title} items={links.tracks} />
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
