import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isLocale, type Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadSearch } from "@/server/modules/catalog/controller/catalog.queries";
import type { ThemeOptions } from "@shared/theme-options";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

type PageParams = { locale: string };
type SearchParams = { q?: string };

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.catalog.searchTitle,
    description: dict.catalog.searchDescription,
  };
}

async function SearchResults({
  query,
  locale,
  dict,
  themeOptions,
}: {
  query: string;
  locale: Locale;
  dict: Dictionary;
  themeOptions: ThemeOptions;
}) {
  const clean = query.trim();
  if (clean.length === 0) {
    return (
      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-12 text-center">
        <p className="text-muted text-base">{dict.catalog.searchPrompt}</p>
      </div>
    );
  }

  const results = await loadSearch(clean);
  const theme = await getActiveTheme();
  const { CourseGrid } = await loadSlots(theme.id);
  const base = { locale, dict, options: themeOptions };

  return <CourseGrid {...base} courses={results} emptyMessage={dict.catalog.noSearchResults} />;
}

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [{ q }, dict, theme] = await Promise.all([searchParams, getDictionary(locale), getActiveTheme()]);

  const { Header, CatalogHeader, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  const query = q ?? "";

  const breadcrumbs = [
    { label: dict.catalog.home, href: `/${locale}` },
    { label: dict.catalog.searchTitle, current: true, href: `/${locale}/search` },
  ];

  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(
          locale === "ar" ? "en" : "ar",
          `/search${query ? `?q=${encodeURIComponent(query)}` : ""}`,
        )}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <CatalogHeader
            {...base}
            title={dict.catalog.searchTitle}
            subtitle={dict.catalog.searchDescription}
            breadcrumbs={breadcrumbs}
          />

          <form
            method="GET"
            action={`/${locale}/search`}
            className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <span className="text-muted pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder={dict.catalog.searchPlaceholder}
                className="border-line bg-surface text-ink placeholder:text-muted focus:border-line-strong min-h-11 w-full rounded-[var(--radius-control)] border ps-11 pe-4 text-base transition-colors outline-none"
                aria-label={dict.catalog.searchPlaceholder}
              />
            </div>
            <button
              type="submit"
              className="bg-primary text-primary-ink min-h-11 cursor-pointer rounded-[var(--radius-control)] px-6 text-base font-bold transition-opacity hover:opacity-95"
            >
              {dict.catalog.searchButton}
            </button>
          </form>

          <Suspense
            key={query}
            fallback={
              <div className="border-line bg-surface animate-pulse rounded-[var(--radius-card)] border p-12 text-center">
                <p className="text-muted text-base">{dict.catalog.searchButton}...</p>
              </div>
            }
          >
            <SearchResults query={query} locale={locale} dict={dict} themeOptions={theme.options} />
          </Suspense>
        </div>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
