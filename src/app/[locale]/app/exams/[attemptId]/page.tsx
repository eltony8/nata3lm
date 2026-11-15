import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadAttemptForRunner } from "@/server/modules/assessments/controller/assessments.queries";
import { ExamRunner } from "@/components/assessment/ExamRunner";
import type { StudentQuestion } from "@/components/assessment/QuestionInput";
import { assessmentText, errorText } from "@/components/assessment/text";
import { errorCode } from "@/components/assessment/format";
import { Notice } from "@/components/assessment/Panel";

export const instant = false;

type Props = { params: Promise<{ locale: string; attemptId: string }> };

export default async function ExamPage({ params }: Props) {
  const { locale, attemptId } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} attemptId={attemptId} />
    </Suspense>
  );
}

async function Content({ locale, attemptId }: { locale: Locale; attemptId: string }) {
  const t = assessmentText(locale);
  const user = await requireUser(locale, `/${locale}/app/exams/${attemptId}`);
  let data;
  try {
    data = await loadAttemptForRunner(user, attemptId);
  } catch (error) {
    return <Notice>{errorText(t, errorCode(error))}</Notice>;
  }
  const resultHref = `/${locale}/app/exams/${attemptId}/result`;
  if (data.submitted) redirect(resultHref);

  return (
    <ExamRunner
      locale={locale}
      attemptId={attemptId}
      title={locale === "ar" ? data.assessment.titleAr : data.assessment.titleEn}
      deadlineAt={data.deadlineAt ? data.deadlineAt.toISOString() : null}
      serverNow={new Date().toISOString()}
      questions={data.questions as StudentQuestion[]}
      initialResponses={data.responses}
      resultHref={resultHref}
    />
  );
}
