import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ComponentType } from "react";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadPublicCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import type { CourseCardProps, SlotBase } from "@/themes/contracts";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ free?: string }> };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return {
    title: locale === "ar" ? "كل المواد" : "All subjects",
    description:
      locale === "ar" ? "كل المواد والمسارات، وابدأ بدرس مجاني." : "Every subject and track; start with a free lesson.",
  };
}

/** "All subjects" (and the hero's "try a free lesson" link: ?free=1). */
export default async function CoursesPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { Header, CatalogHeader, CourseCard, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);
  const ar = locale === "ar";
  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(ar ? "en" : "ar", "/courses")}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <CatalogHeader
            {...base}
            title={ar ? "كل المواد" : "All subjects"}
            subtitle={
              ar
                ? "اختار مادتك وابدأ بدرس مجاني قبل ما تشترك."
                : "Pick a subject and start with a free lesson before you subscribe."
            }
            breadcrumbs={[
              { label: dict.catalog.home, href: `/${locale}` },
              { label: ar ? "كل المواد" : "All subjects", href: `/${locale}/courses`, current: true },
            ]}
          />
          <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
            <CourseList locale={locale} base={base} CourseCard={CourseCard} searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}

async function CourseList({
  locale,
  base,
  CourseCard,
  searchParams,
}: {
  locale: Locale;
  base: SlotBase;
  CourseCard: ComponentType<CourseCardProps>;
  searchParams: Promise<{ free?: string }>;
}) {
  const ar = locale === "ar";
  const free = (await searchParams).free === "1";
  const courses = await loadPublicCourses(free);
  const chip = (active: boolean) =>
    `inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-bold no-underline ${active ? "bg-primary text-primary-ink" : "bg-surface-2 text-ink"}`;
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label={ar ? "فلتر" : "Filter"} className="flex flex-wrap gap-2">
        <Link href={`/${locale}/courses`} className={chip(!free)} aria-current={!free ? "page" : undefined}>
          {ar ? "الكل" : "All"}
        </Link>
        <Link href={`/${locale}/courses?free=1`} className={chip(free)} aria-current={free ? "page" : undefined}>
          🎁 {ar ? "فيها درس مجاني" : "Has a free lesson"}
        </Link>
      </nav>
      {courses.length === 0 ? (
        <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-8 text-center">
          {ar ? "مفيش مواد هنا لسه." : "No subjects here yet."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseCard key={c.id} {...base} course={c} href={`/${locale}/courses/${c.slug}`} />
          ))}
        </div>
      )}
    </div>
  );
}
