import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";
import { loadCourseEditor } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../../nav-helper";
import { CourseForm } from "../course-form";
import { ReviewTab } from "../review-tab";
import { StructureEditor } from "../structure-editor";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.teach.courseDetails} - ${dict.brand}` };
}

async function CourseEditorContent({
  locale,
  courseId,
  searchParams,
}: {
  locale: Locale;
  courseId: string;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser(locale, `/${locale}/teach/courses/${courseId}`);

  let editorData;
  try {
    editorData = await loadCourseEditor(user, courseId);
  } catch {
    notFound();
  }

  const { tab = "details" } = await searchParams;

  const [dict, theme, { reference }] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadOnboarding(user),
  ]);

  const { course, branchIds, units, reviews, canEdit } = editorData;

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/teach`);
  const base = { locale, dict, options: theme.options, capabilities };

  const courseTitle = locale === "ar" ? course.titleAr : course.titleEn;

  const readOnlyReason = !canEdit
    ? course.status === "in_review"
      ? dict.teach.readOnlyInReview
      : course.status === "published"
        ? dict.teach.readOnlyPublished
        : dict.teach.readOnlyGeneric
    : undefined;

  const tabs = [
    { id: "details", label: dict.teach.tabDetails, href: `/${locale}/teach/courses/${courseId}?tab=details` },
    { id: "structure", label: dict.teach.tabStructure, href: `/${locale}/teach/courses/${courseId}?tab=structure` },
    { id: "review", label: dict.teach.tabReview, href: `/${locale}/teach/courses/${courseId}?tab=review` },
    // T-010: quizzes, exams and assignments live on their own route.
    {
      id: "assessments",
      label: locale === "ar" ? "الاختبارات" : "Assessments",
      href: `/${locale}/teach/courses/${courseId}/assessments`,
    },
    // T-014: progress and video report for this course.
    {
      id: "reports",
      label: locale === "ar" ? "التقرير" : "Report",
      href: `/${locale}/teach/courses/${courseId}/reports`,
    },
  ];

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-sm">
          <Link href={`/${locale}/teach`} className="text-muted hover:text-ink no-underline">
            {dict.teach.myCourses}
          </Link>
          <span className="text-muted">/</span>
          <span className="text-ink max-w-xs truncate font-semibold">{courseTitle}</span>
        </div>

        {/* Course Header */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{courseTitle}</h1>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                course.status === "draft"
                  ? "bg-surface-2 text-muted"
                  : course.status === "in_review"
                    ? "bg-signal-soft text-signal-ink"
                    : course.status === "published"
                      ? "bg-primary-soft text-primary"
                      : "bg-surface-2 text-muted"
              }`}
            >
              {dict.teach[
                course.status === "draft"
                  ? "statusDraft"
                  : course.status === "in_review"
                    ? "statusInReview"
                    : course.status === "published"
                      ? "statusPublished"
                      : "statusArchived"
              ] || course.status}
            </span>
          </div>
          <p className="text-muted font-mono text-xs">{course.slug}</p>
        </div>

        {/* Read-only Banner */}
        {!canEdit && readOnlyReason && (
          <div
            role="status"
            className="border-line bg-surface-2 text-muted rounded-[var(--radius-card)] border p-4 text-sm font-semibold"
          >
            {readOnlyReason}
          </div>
        )}

        {/* Tab Navigation */}
        {/* Scrolls sideways on phones (5 tabs don't fit in 375 px). */}
        <div className="border-line -mx-1 flex overflow-x-auto border-b px-1">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <Link
                key={t.id}
                href={t.href}
                className={`relative inline-flex min-h-[44px] shrink-0 items-center px-4 text-sm font-bold whitespace-nowrap no-underline transition-colors sm:px-5 ${
                  active ? "text-primary border-b-2 border-[var(--color-primary)]" : "text-muted hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="pt-2">
          {tab === "details" && (
            <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 sm:p-8">
              <CourseForm
                locale={locale}
                dict={dict}
                reference={reference}
                initialData={{
                  id: course.id,
                  kind: course.kind as "university_subject" | "track_course" | "general",
                  universityId: course.universityId,
                  branchIds,
                  trackId: course.trackId,
                  titleAr: course.titleAr,
                  titleEn: course.titleEn,
                  slug: course.slug,
                  code: course.code,
                  summaryAr: course.summaryAr,
                  summaryEn: course.summaryEn,
                  color: course.color,
                  termLabel: course.termLabel,
                  termEndsAt: course.termEndsAt ? course.termEndsAt.toISOString() : null,
                  groupLink: course.groupLink,
                }}
                readOnly={!canEdit}
                readOnlyReason={readOnlyReason}
              />
            </div>
          )}

          {tab === "structure" && (
            <StructureEditor courseId={course.id} units={units} locale={locale} dict={dict} readOnly={!canEdit} />
          )}

          {tab === "review" && (
            <ReviewTab
              courseId={course.id}
              status={course.status}
              canEdit={canEdit}
              reviews={reviews}
              locale={locale}
              dict={dict}
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default async function CourseEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <CourseEditorContent locale={locale} courseId={id} searchParams={searchParams} />
    </Suspense>
  );
}
