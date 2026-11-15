import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadAssessmentsForAuthor } from "@/server/modules/assessments/controller/assessments.queries";
import { loadCourseEditor } from "@/server/modules/catalog/controller/catalog.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { AssessmentSettingsForm } from "@/components/assessment/AuthorForms";
import { assessmentText } from "@/components/assessment/text";
import { formatDateTime } from "@/components/assessment/format";
import { Chip, Notice, Panel } from "@/components/assessment/Panel";

export const instant = false;

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function CourseAssessmentsPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} courseId={id} />
    </Suspense>
  );
}

async function Content({ locale, courseId }: { locale: Locale; courseId: string }) {
  const t = assessmentText(locale);
  const path = `/${locale}/teach/courses/${courseId}/assessments`;
  const user = await requireUser(locale, path);
  let course;
  let list;
  try {
    [{ course }, list] = await Promise.all([
      loadCourseEditor(user, courseId),
      loadAssessmentsForAuthor(user, courseId),
    ]);
  } catch {
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Notice>{t.errors["assessment.no_access"]}</Notice>
      </TeachShell>
    );
  }
  const courseTitle = locale === "ar" ? course.titleAr : course.titleEn;

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <nav className="text-muted flex items-center gap-2 text-sm">
        <Link href={`/${locale}/teach/courses/${courseId}`} className="hover:text-ink">
          {courseTitle}
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink font-semibold">{t.tab}</span>
      </nav>
      <h1 className="font-display text-ink text-2xl font-black">{t.tab}</h1>

      {list.length === 0 ? (
        <p className="text-muted text-sm">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((a) => (
            <li key={a.id}>
              <Link
                href={`${path}/${a.id}`}
                className="border-line bg-surface hover:border-primary flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 no-underline sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex flex-col gap-1">
                  <span className="flex flex-wrap gap-2">
                    <Chip tone="primary">{t.kind[a.kind]}</Chip>
                    <Chip tone={a.published ? "ok" : "muted"}>{a.published ? t.published : t.draft}</Chip>
                    {a.ungraded > 0 && <Chip tone="bad">{t.pending(a.ungraded)}</Chip>}
                  </span>
                  <span className="text-ink font-bold">{locale === "ar" ? a.titleAr : a.titleEn}</span>
                </span>
                <span className="text-muted text-xs">
                  {a.kind !== "assignment" ? t.questions(a.questionCount) : ""}
                  {a.closesAt ? ` · ${t.closesAt}: ${formatDateTime(a.closesAt, locale)}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Panel>
        <h2 className="text-ink mb-4 text-lg font-black">{t.newAssessment}</h2>
        <AssessmentSettingsForm locale={locale} courseId={courseId} />
      </Panel>
    </TeachShell>
  );
}
