import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadUniversities } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

type PageParams = { locale: string };

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.catalog.universities,
    description: dict.catalog.universitiesDescription,
  };
}

export default async function UniversitiesPage({ params }: { params: Promise<PageParams> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [dict, theme, universitiesList] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadUniversities(),
  ]);

  const { Header, CatalogHeader, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  const breadcrumbs = [
    { label: dict.catalog.home, href: `/${locale}` },
    { label: dict.catalog.universities, current: true, href: `/${locale}/universities` },
  ];

  return (
    <>
      <Header
        {...base}
        links={links.nav.map((l) => ({
          ...l,
          current: l.href === links.universities,
        }))}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", "/universities")}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <CatalogHeader
            {...base}
            title={dict.catalog.universities}
            subtitle={dict.catalog.universitiesDescription}
            breadcrumbs={breadcrumbs}
          />

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {universitiesList.map((uni) => {
              const name = locale === "ar" ? uni.nameAr : uni.nameEn;
              const countWord =
                locale === "ar"
                  ? uni.courseCount === 1
                    ? dict.catalog.subject
                    : dict.catalog.subjects
                  : uni.courseCount === 1
                    ? dict.catalog.subject
                    : dict.catalog.subjects;

              return (
                <Link
                  key={uni.id}
                  href={`/${locale}/universities/${uni.slug}`}
                  className="border-line bg-surface hover:border-line-strong hover:bg-surface-2 group flex min-h-[120px] flex-col justify-between rounded-[var(--radius-card)] border p-6 no-underline transition-all focus-visible:outline-2"
                >
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="font-display text-ink group-hover:text-primary text-xl font-bold transition-colors">
                      {name}
                    </h2>
                    <span className="text-muted group-hover:text-primary flex h-8 w-8 shrink-0 items-center justify-center transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="rtl:rotate-180"
                        aria-hidden="true"
                      >
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </span>
                  </div>
                  <div className="border-line text-muted mt-4 border-t pt-3 text-sm font-medium">
                    <span>
                      {uni.courseCount} {countWord}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
