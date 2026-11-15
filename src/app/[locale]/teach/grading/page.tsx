import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadGradingQueue } from "@/server/modules/assessments/controller/assessments.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { GradeForm } from "@/components/assessment/GradeForm";
import { SubmissionFileButton } from "@/components/assessment/StudentActions";
import { assessmentText } from "@/components/assessment/text";
import { formatDateTime } from "@/components/assessment/format";
import { Panel } from "@/components/assessment/Panel";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function GradingPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const t = assessmentText(locale);
  const path = `/${locale}/teach/grading`;
  const user = await requireUser(locale, path);
  const queue = await loadGradingQueue(user);

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <h1 className="font-display text-ink text-2xl font-black">{t.grading}</h1>
      {queue.length === 0 ? (
        <p className="text-muted text-sm">{t.gradingEmpty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {queue.map((row) => (
            <li key={row.submission.id}>
              <Panel>
                <p className="text-muted text-xs font-bold">
                  {locale === "ar" ? row.courseTitleAr : row.courseTitleEn} ·{" "}
                  {locale === "ar" ? row.assessment.titleAr : row.assessment.titleEn}
                </p>
                <p className="text-ink mt-1 font-bold">
                  {t.student}: {row.studentName}
                </p>
                <p className="text-muted text-xs">
                  {t.submitted}: {formatDateTime(row.submission.submittedAt, locale)}
                </p>
                {row.fileName && (
                  <p className="mt-3 text-sm">
                    📎 <bdi dir="ltr">{row.fileName}</bdi>{" "}
                    <SubmissionFileButton locale={locale} submissionId={row.submission.id} />
                  </p>
                )}
                {row.submission.text && (
                  <p className="bg-surface-2 text-ink mt-3 max-h-64 overflow-auto rounded-[var(--radius-control)] p-3 text-sm whitespace-pre-line">
                    {row.submission.text}
                  </p>
                )}
                <div className="border-line mt-4 border-t pt-4">
                  <GradeForm locale={locale} submissionId={row.submission.id} maxScore={row.assessment.maxScore} />
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </TeachShell>
  );
}
