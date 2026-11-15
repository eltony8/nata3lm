import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadUniversityCatalog } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

type PageParams = { locale: string; slug: string };
type SearchParams = { branch?: string };

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const data = await loadUniversityCatalog(slug);
  if (!data) notFound();
  const title = locale === "ar" ? data.university.nameAr : data.university.nameEn;
  return {
    title,
    description: title,
  };
}

export default async function UniversityCatalogPage({
  params,
  searchParams,
}: {
  params: Promise<PageParams>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const [{ branch }, data, dict, theme] = await Promise.all([
    searchParams,
    loadUniversityCatalog(slug),
    getDictionary(locale),
    getActiveTheme(),
  ]);

  if (!data) notFound();

  const { Header, CatalogHeader, CourseGrid, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  const universityName = locale === "ar" ? data.university.nameAr : data.university.nameEn;

  const breadcrumbs = [
    { label: dict.catalog.home, href: `/${locale}` },
    { label: dict.catalog.universities, href: `/${locale}/universities` },
    { label: universityName, current: true, href: `/${locale}/universities/${slug}` },
  ];

  const filterChips = [
    {
      label: dict.catalog.allBranches,
      href: `/${locale}/universities/${slug}`,
      active: !branch,
    },
    ...data.branches.map((b) => ({
      label: locale === "ar" ? b.nameAr : b.nameEn,
      href: `/${locale}/universities/${slug}?branch=${b.slug}`,
      active: branch === b.slug,
    })),
  ];

  let filteredCourses = data.courses;
  if (branch) {
    const selectedBranch = data.branches.find((b) => b.slug === branch);
    if (selectedBranch) {
      filteredCourses = data.courses.filter((c) => c.branchIds.length === 0 || c.branchIds.includes(selectedBranch.id));
    } else {
      filteredCourses = [];
    }
  }

  return (
    <>
      <Header
        {...base}
        links={links.nav.map((l) => ({
          ...l,
          current: l.href === links.universities,
        }))}
        alternateHref={links.alternate(
          locale === "ar" ? "en" : "ar",
          `/universities/${slug}${branch ? `?branch=${branch}` : ""}`,
        )}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <CatalogHeader
            {...base}
            title={universityName}
            breadcrumbs={breadcrumbs}
            filterChips={data.branches.length > 0 ? filterChips : undefined}
          />
          <CourseGrid {...base} courses={filteredCourses} emptyMessage={dict.catalog.noCourses} />
        </div>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
