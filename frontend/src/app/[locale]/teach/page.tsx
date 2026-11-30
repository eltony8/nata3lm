import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadManagedCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../nav-helper";
import { TeacherSummary } from "@/components/admin-reports/TeacherSummary";
import { DashboardCharts } from "@/components/admin-reports/DashboardCharts";
import { loadTeacherCharts } from "@/server/modules/reports/controller/admin.queries";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.teach.title} - ${dict.brand}` };
}

async function TeachDashboardContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireUser(locale, `/${locale}/teach`);
  if (!can(user, "courses.create") && !can(user, "courses.manage_any")) {
    notFound();
  }

  const { status } = await searchParams;
  const [dict, theme, courses, charts] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadManagedCourses(user, status),
    loadTeacherCharts(user),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/teach`);
  const base = { locale, dict, options: theme.options, capabilities };

  const statusChips = [
    { label: dict.teach.filterAll, href: `/${locale}/teach`, active: !status },
    { label: dict.teach.filterDraft, href: `/${locale}/teach?status=draft`, active: status === "draft" },
    { label: dict.teach.filterInReview, href: `/${locale}/teach?status=in_review`, active: status === "in_review" },
    { label: dict.teach.filterPublished, href: `/${locale}/teach?status=published`, active: status === "published" },
    { label: dict.teach.filterArchived, href: `/${locale}/teach?status=archived`, active: status === "archived" },
  ];

  const getStatusBadge = (courseStatus: string) => {
    switch (courseStatus) {
      case "draft":
        return { label: dict.teach.statusDraft, className: "bg-surface-2 text-muted" };
      case "in_review":
        return { label: dict.teach.statusInReview, className: "bg-signal-soft text-signal-ink" };
      case "published":
        return { label: dict.teach.statusPublished, className: "bg-primary-soft text-primary" };
      case "archived":
        return { label: dict.teach.statusArchived, className: "bg-surface-2 text-muted opacity-70" };
      default:
        return { label: courseStatus, className: "bg-surface-2 text-muted" };
    }
  };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        {/* Top Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.teach.myCourses}</h1>
            <p className="text-muted mt-1 text-sm">
              {locale === "ar"
                ? "أنشئ موادك، ارفع الفيديوهات والملفات، وتابع اختبارات وأسئلة طلابك من مكان واحد."
                : "Create courses, upload videos and files, and manage exams and student questions."}
            </p>
          </div>
          {can(user, "courses.create") && (
            <Link
              href={`/${locale}/teach/courses/new`}
              className="bg-lime text-lime-ink inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[var(--radius-control)] px-5 text-sm font-extrabold no-underline shadow-xs transition-opacity hover:opacity-90"
            >
              + {dict.teach.newCourse}
            </Link>
          )}
        </div>

        {/* Quick Teacher Shortcuts */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href={`/${locale}/teach/question-bank`}
            className="border-line bg-surface hover:border-lime flex min-h-[56px] items-center justify-between rounded-[var(--radius-card)] border px-4 py-3 no-underline transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="bg-lime/25 text-lime-ink flex size-9 items-center justify-center rounded-xl text-sm font-black">
                ☰
              </span>
              <div>
                <p className="text-ink text-sm font-bold">{locale === "ar" ? "بنك الأسئلة" : "Question Bank"}</p>
                <p className="text-muted text-[11px]">
                  {locale === "ar" ? "أسئلة مشتركة واستيراد CSV" : "Reusable banks & CSV"}
                </p>
              </div>
            </div>
            <span className="text-muted text-xs">←</span>
          </Link>
          <Link
            href={`/${locale}/teach/grading`}
            className="border-line bg-surface hover:border-lime flex min-h-[56px] items-center justify-between rounded-[var(--radius-card)] border px-4 py-3 no-underline transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="bg-lime/25 text-lime-ink flex size-9 items-center justify-center rounded-xl text-sm font-black">
                ✓
              </span>
              <div>
                <p className="text-ink text-sm font-bold">{locale === "ar" ? "التصحيح والواجبات" : "Grading Queue"}</p>
                <p className="text-muted text-[11px]">
                  {locale === "ar" ? "راجع تسليمات الطلاب" : "Review student work"}
                </p>
              </div>
            </div>
            <span className="text-muted text-xs">←</span>
          </Link>
          <Link
            href={`/${locale}/teach/questions`}
            className="border-line bg-surface hover:border-signal flex min-h-[56px] items-center justify-between rounded-[var(--radius-card)] border px-4 py-3 no-underline transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="bg-signal-soft text-signal-ink flex size-9 items-center justify-center rounded-xl text-sm font-black">
                ؟
              </span>
              <div>
                <p className="text-ink text-sm font-bold">{locale === "ar" ? "أسئلة الطلاب" : "Student Questions"}</p>
                <p className="text-muted text-[11px]">
                  {locale === "ar" ? "الرد على استفسارات الدروس" : "Answer lesson Q&A"}
                </p>
              </div>
            </div>
            <span className="text-muted text-xs">←</span>
          </Link>
          <Link
            href={`/${locale}/teach/packages`}
            className="border-line bg-surface hover:border-primary flex min-h-[56px] items-center justify-between rounded-[var(--radius-card)] border px-4 py-3 no-underline transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="bg-primary-soft text-primary flex size-9 items-center justify-center rounded-xl text-sm font-black">
                ⊞
              </span>
              <div>
                <p className="text-ink text-sm font-bold">{locale === "ar" ? "باكدجات موادي" : "My Packages"}</p>
                <p className="text-muted text-[11px]">
                  {locale === "ar" ? "أنشئ عروض وباقات لموادك" : "Bundle your courses"}
                </p>
              </div>
            </div>
            <span className="text-muted text-xs">←</span>
          </Link>
        </div>

        {/* T-014: students, questions, grading and earnings at a glance */}
        <TeacherSummary locale={locale} user={user} />
        <DashboardCharts locale={locale} charts={charts} scope="teacher" />

        {/* Status Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {statusChips.map((chip) => (
            <Link
              key={chip.href}
              href={chip.href}
              className={`inline-flex min-h-[38px] items-center rounded-full px-4 text-xs font-semibold no-underline transition-colors ${
                chip.active
                  ? "bg-primary text-primary-ink"
                  : "bg-surface-2 text-muted hover:text-ink hover:bg-surface border border-[var(--color-line)]"
              }`}
            >
              {chip.label}
            </Link>
          ))}
        </div>

        {/* Course List or Empty State */}
        {courses.length === 0 ? (
          <div className="border-line bg-surface rounded-[var(--radius-card)] border p-12 text-center">
            <p className="text-muted text-base">{dict.teach.noCourses}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => {
              const badge = getStatusBadge(c.status);
              const title = locale === "ar" ? c.titleAr : c.titleEn;
              return (
                <div
                  key={c.id}
                  className="border-line bg-surface hover:border-primary group flex flex-col justify-between rounded-[var(--radius-card)] border p-5 transition-colors"
                >
                  <Link
                    href={`/${locale}/teach/courses/${c.id}?tab=structure`}
                    className="flex flex-col gap-2.5 no-underline"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted text-xs font-medium tracking-wider uppercase">
                        {c.kind === "university_subject"
                          ? dict.teach.kindUniversity
                          : c.kind === "track_course"
                            ? dict.teach.kindTrack
                            : dict.teach.kindGeneral}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                    <h2 className="font-display text-ink group-hover:text-primary text-lg font-bold transition-colors">
                      {title}
                    </h2>
                    <span className="text-muted font-mono text-[11px]" dir="ltr">
                      {c.slug}
                    </span>
                  </Link>
                  <div className="border-line mt-4 flex flex-wrap items-center gap-2 border-t pt-3 text-xs">
                    <Link
                      href={`/${locale}/teach/courses/${c.id}?tab=structure`}
                      className="bg-lime text-lime-ink inline-flex min-h-[36px] items-center rounded-lg px-3 font-extrabold no-underline transition-opacity hover:opacity-90"
                    >
                      {locale === "ar" ? "الدروس والفيديوهات" : "Lessons & Video"}
                    </Link>
                    <Link
                      href={`/${locale}/teach/courses/${c.id}/assessments`}
                      className="border-line bg-surface-2 text-ink hover:border-primary inline-flex min-h-[36px] items-center rounded-lg border px-2.5 font-semibold no-underline"
                    >
                      {locale === "ar" ? "الاختبارات" : "Exams"}
                    </Link>
                    <Link
                      href={`/${locale}/teach/courses/${c.id}/reports`}
                      className="border-line bg-surface-2 text-ink hover:border-primary inline-flex min-h-[36px] items-center rounded-lg border px-2.5 font-semibold no-underline"
                    >
                      {locale === "ar" ? "التقارير" : "Reports"}
                    </Link>
                    <Link
                      href={`/${locale}/teach/courses/${c.id}?tab=details`}
                      className="border-line bg-surface-2 text-muted hover:text-ink inline-flex min-h-[36px] items-center rounded-lg border px-2.5 font-semibold no-underline"
                    >
                      {locale === "ar" ? "الإعدادات" : "Settings"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default async function TeachPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <TeachDashboardContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
