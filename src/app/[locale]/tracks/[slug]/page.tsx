import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadTrackCatalog } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

type PageParams = { locale: string; slug: string };

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const data = await loadTrackCatalog(slug);
  if (!data) notFound();
  const title = locale === "ar" ? data.track.nameAr : data.track.nameEn;
  return {
    title,
    description: title,
  };
}

export default async function TrackCatalogPage({ params }: { params: Promise<PageParams> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const [data, dict, theme] = await Promise.all([loadTrackCatalog(slug), getDictionary(locale), getActiveTheme()]);

  if (!data) notFound();

  const { Header, CatalogHeader, CourseGrid, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  const trackName = locale === "ar" ? data.track.nameAr : data.track.nameEn;

  const breadcrumbs = [
    { label: dict.catalog.home, href: `/${locale}` },
    { label: trackName, current: true, href: `/${locale}/tracks/${slug}` },
  ];

  return (
    <>
      <Header
        {...base}
        links={links.nav.map((l) => ({
          ...l,
          current: l.href === `/${locale}/tracks/${slug}`,
        }))}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", `/tracks/${slug}`)}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <CatalogHeader {...base} title={trackName} breadcrumbs={breadcrumbs} />
          <CourseGrid {...base} courses={data.courses} emptyMessage={dict.catalog.noCourses} />
        </div>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
