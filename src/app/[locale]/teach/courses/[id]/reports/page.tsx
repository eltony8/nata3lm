import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadCourseProgressReport, loadVideoReport } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { ProgressReport, VideoReport } from "@/components/admin-reports/LearningReports";
import { Forbidden, isForbidden, PageTitle } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function CourseReportPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} courseId={id} />
    </Suspense>
  );
}

async function Content({ locale, courseId }: { locale: Locale; courseId: string }) {
  const ar = locale === "ar";
  const path = `/${locale}/teach/courses/${courseId}/reports`;
  const user = await requireUser(locale, path);
  let progress;
  let video;
  try {
    [progress, video] = await Promise.all([loadCourseProgressReport(user, courseId), loadVideoReport(user, courseId)]);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "تقرير المادة" : "Course report"}
        back={{ href: `/${locale}/teach/courses/${courseId}`, label: ar ? "← المادة" : "← Course" }}
      />
      <ProgressReport locale={locale} r={progress} />
      <VideoReport locale={locale} rows={video} showCourse={false} />
      <Link href={`/${locale}/teach/courses/${courseId}/assessments`} className="text-primary text-sm font-bold">
        {ar ? "الاختبارات →" : "Assessments →"}
      </Link>
    </TeachShell>
  );
}
