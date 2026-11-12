import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { siteLinks } from "@/lib/site-links";
import { loadPublicCourse } from "@/server/loaders/catalog";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import type { NavLink } from "@/themes/contracts";
import { CourseAssessments } from "@/components/assessment/CourseAssessments";

type PageParams = { locale: string; slug: string };

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const data = await loadPublicCourse(slug);
  if (!data) notFound();
  const title = locale === "ar" ? data.course.titleAr : data.course.titleEn;
  const description = locale === "ar" ? data.course.summaryAr : data.course.summaryEn;
  return {
    title,
    description,
  };
}

export default async function CourseLandingPage({ params }: { params: Promise<PageParams> }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const [data, dict, theme] = await Promise.all([loadPublicCourse(slug), getDictionary(locale), getActiveTheme()]);

  if (!data) notFound();

  const { Header, CourseLanding, Footer } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const links = siteLinks(locale, dict);

  const { course, university, track, branches, teachers, units, totals } = data;
  const title = locale === "ar" ? course.titleAr : course.titleEn;
  const summary = locale === "ar" ? course.summaryAr : course.summaryEn;

  // Breadcrumbs
  const breadcrumbs: NavLink[] = [{ label: dict.catalog.home, href: `/${locale}` }];
  if (university) {
    breadcrumbs.push({
      label: dict.catalog.universities,
      href: `/${locale}/universities`,
    });
    breadcrumbs.push({
      label: locale === "ar" ? university.nameAr : university.nameEn,
      href: `/${locale}/universities/${university.slug}`,
    });
  } else if (track) {
    breadcrumbs.push({
      label: locale === "ar" ? track.nameAr : track.nameEn,
      href: `/${locale}/tracks/${track.slug}`,
    });
  }
  breadcrumbs.push({
    label: title,
    current: true,
    href: `/${locale}/courses/${course.slug}`,
  });

  // Institution / affiliation line
  const institutionName = university
    ? locale === "ar"
      ? university.nameAr
      : university.nameEn
    : track
      ? locale === "ar"
        ? track.nameAr
        : track.nameEn
      : null;

  const branchNames = branches.map((b) => (locale === "ar" ? b.nameAr : b.nameEn)).join("، ");

  // Totals formatting
  const hours = Math.floor(totals.minutes / 60);
  const mins = totals.minutes % 60;
  let durationStr = "";
  if (hours > 0 && mins > 0) {
    durationStr = `${hours} ${hours === 1 ? dict.catalog.hour : dict.catalog.hours} ${mins} ${dict.catalog.minute}`;
  } else if (hours > 0) {
    durationStr = `${hours} ${hours === 1 ? dict.catalog.hour : dict.catalog.hours}`;
  } else {
    durationStr = `${mins} ${dict.catalog.minute}`;
  }
  const lessonUnitWord = totals.lessons === 1 ? dict.catalog.lesson : dict.catalog.lessons;
  const totalsText = `${totals.lessons} ${lessonUnitWord} · ${durationStr}`;

  const headerNode = (
    <div style={{ "--c": course.color } as CSSProperties} className="flex flex-col gap-4">
      <nav aria-label={dict.catalog.breadcrumbsLabel} className="mb-2">
        <ol className="text-muted flex flex-wrap items-center gap-2 text-sm">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <li key={crumb.href || idx} className="flex items-center gap-2">
                {idx > 0 && (
                  <span aria-hidden="true" className="opacity-40">
                    /
                  </span>
                )}
                {isLast || !crumb.href ? (
                  <span aria-current="page" className="text-ink font-semibold">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="text-muted hover:text-ink no-underline transition-colors hover:underline"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex flex-wrap items-center gap-3">
        <span className="h-2 w-14 rounded-full" style={{ backgroundColor: "var(--c)" }} aria-hidden="true" />
        {course.code && (
          <span
            className="text-ink inline-flex items-center rounded-[var(--radius-control)] px-3 py-1 text-sm font-bold"
            style={{ backgroundColor: "color-mix(in srgb, var(--c) 15%, transparent)" }}
          >
            {course.code}
          </span>
        )}
        {course.termLabel && <span className="text-muted text-sm font-medium">{course.termLabel}</span>}
      </div>

      <h1 className="font-display text-ink text-3xl font-extrabold sm:text-4xl">{title}</h1>

      {institutionName && (
        <div className="text-muted flex flex-wrap items-center gap-2 text-sm font-medium">
          <span>{institutionName}</span>
          {branchNames && (
            <>
              <span aria-hidden="true">·</span>
              <span>{branchNames}</span>
            </>
          )}
        </div>
      )}

      {teachers.length > 0 && (
        <div className="text-muted flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink font-bold">{dict.catalog.teachers}:</span>
          <span>{teachers.map((t) => t.name).join("، ")}</span>
        </div>
      )}

      <p className="text-ink/80 mt-2 text-base leading-relaxed sm:text-lg">{summary}</p>
    </div>
  );

  const outlineNode = (
    <section aria-label={dict.catalog.courseOutline} className="space-y-4">
      <div className="border-line flex items-center justify-between border-b pb-3">
        <h2 className="font-display text-ink text-xl font-bold">{dict.catalog.courseOutline}</h2>
        <span className="text-muted text-sm font-medium">{totalsText}</span>
      </div>

      <div className="space-y-3">
        {units.map((unit, unitIdx) => (
          <details
            key={unit.id}
            open={unitIdx === 0}
            className="group border-line bg-surface overflow-hidden rounded-[var(--radius-card)] border transition-colors"
          >
            <summary className="hover:bg-surface-2 text-ink flex cursor-pointer list-none items-center justify-between p-4 font-bold select-none [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-muted transition-transform group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
                <span className="text-base sm:text-lg">{locale === "ar" ? unit.titleAr : unit.titleEn}</span>
              </span>
              <span className="text-muted text-xs font-normal">
                {unit.lessons.length} {unit.lessons.length === 1 ? dict.catalog.lesson : dict.catalog.lessons}
              </span>
            </summary>
            <div className="border-line border-t px-4 py-2">
              <ul className="divide-line divide-y">
                {unit.lessons.map((lesson) => {
                  const lessonTitle = locale === "ar" ? lesson.titleAr : lesson.titleEn;
                  const content = (
                    <>
                      <div className="flex items-center gap-3">
                        <span className="text-muted flex h-6 w-6 shrink-0 items-center justify-center">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polygon points="5 3 19 12 5 21 5 3" />
                          </svg>
                        </span>
                        <span className="text-ink text-sm font-medium sm:text-base">{lessonTitle}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        {lesson.isFreePreview && (
                          <span className="bg-signal-soft text-signal-ink rounded-[var(--radius-control)] px-2.5 py-0.5 text-xs font-bold">
                            {dict.catalog.freePreviewBadge}
                          </span>
                        )}
                        <span className="text-muted text-xs font-medium">
                          {lesson.estimatedMinutes} {dict.catalog.minute}
                        </span>
                      </div>
                    </>
                  );

                  return (
                    <li key={lesson.id} className="flex min-h-11 items-center justify-between py-2.5">
                      {lesson.isFreePreview ? (
                        <Link
                          href={`/${locale}/learn/${course.slug}/${lesson.slug}`}
                          className="hover:text-primary flex w-full items-center justify-between no-underline transition-colors"
                        >
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </details>
        ))}
      </div>
      {/* T-010: quizzes and assignments for enrolled students (reads the session). */}
      <Suspense fallback={null}>
        <CourseAssessments locale={locale} courseId={course.id} />
      </Suspense>
    </section>
  );

  const ctaNode = (
    <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-ink font-display text-lg font-bold">{dict.catalog.enrollmentTitle}</span>
        <span className="border-line bg-surface-2 text-muted rounded-[var(--radius-control)] border px-2.5 py-0.5 text-xs font-bold">
          {dict.catalog.enrollmentComingSoon}
        </span>
      </div>
      <p className="text-muted mb-6 text-sm leading-relaxed">{dict.catalog.enrollmentPlaceholder}</p>
      <button
        type="button"
        disabled
        className="border-line bg-surface-2 text-muted w-full cursor-not-allowed rounded-[var(--radius-control)] border px-4 py-3 text-center text-sm font-bold opacity-75"
      >
        {dict.catalog.enrollmentPlaceholder}
      </button>
    </div>
  );

  return (
    <>
      <Header
        {...base}
        links={links.nav}
        alternateHref={links.alternate(locale === "ar" ? "en" : "ar", `/courses/${slug}`)}
        signInHref={links.signIn}
      />
      <main id="main" className="flex-1">
        <CourseLanding {...base} header={headerNode} outline={outlineNode} cta={ctaNode} />
      </main>
      <Footer {...base} links={links.footer} year={2026} />
    </>
  );
}
