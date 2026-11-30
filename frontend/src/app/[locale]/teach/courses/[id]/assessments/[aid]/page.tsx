import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { loadAssessmentEditor, loadEssayResponses } from "@/server/modules/assessments/controller/assessments.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { EssayGradingList } from "@/components/assessment/EssayGradingList";
import {
  AssessmentSettingsForm,
  QuestionList,
  type AssessmentSettings,
  type AuthorQuestion,
} from "@/components/assessment/AuthorForms";
import { assessmentText } from "@/components/assessment/text";
import { Notice, Panel } from "@/components/assessment/Panel";

export const instant = false;

type Props = { params: Promise<{ locale: string; id: string; aid: string }> };

export default async function AssessmentEditorPage({ params }: Props) {
  const { locale, id, aid } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} courseId={id} assessmentId={aid} />
    </Suspense>
  );
}

async function Content({ locale, courseId, assessmentId }: { locale: Locale; courseId: string; assessmentId: string }) {
  const t = assessmentText(locale);
  const base = `/${locale}/teach/courses/${courseId}/assessments`;
  const path = `${base}/${assessmentId}`;
  const user = await requireUser(locale, path);
  let data;
  try {
    data = await loadAssessmentEditor(user, assessmentId);
  } catch {
    data = null;
  }
  if (!data || data.assessment.courseId !== courseId)
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Notice>{t.errors["assessment.no_access"]}</Notice>
      </TeachShell>
    );

  const a = data.assessment;
  const initial: AssessmentSettings = {
    id: a.id,
    kind: a.kind,
    titleAr: a.titleAr,
    titleEn: a.titleEn,
    instructionsAr: a.instructionsAr,
    timeLimitSec: a.timeLimitSec,
    maxAttempts: a.maxAttempts,
    opensAt: a.opensAt ? a.opensAt.toISOString() : null,
    closesAt: a.closesAt ? a.closesAt.toISOString() : null,
    passBps: a.passBps,
    showAnswers: a.showAnswers,
    maxScore: a.maxScore,
    published: a.published,
  };
  const questions: AuthorQuestion[] = data.questions.map((q) => ({
    id: q.id,
    type: q.type,
    promptEn: q.promptEn,
    promptAr: q.promptAr,
    explanationAr: q.explanationAr,
    points: q.points,
    data: (q.data ?? {}) as Record<string, unknown>,
    answer: q.answer,
  }));

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <nav className="text-muted flex flex-wrap items-center gap-2 text-sm">
        <Link href={base} className="hover:text-ink">
          {t.tab}
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink font-semibold">{locale === "ar" ? a.titleAr : a.titleEn}</span>
      </nav>

      <Panel>
        <h1 className="text-ink mb-4 text-xl font-black">{t.settings}</h1>
        <AssessmentSettingsForm locale={locale} courseId={courseId} initial={initial} />
      </Panel>

      {a.kind !== "assignment" ? (
        <>
          <Panel>
            <h2 className="text-ink mb-4 text-lg font-black">
              {t.questionsTitle} ({questions.length})
            </h2>
            <QuestionList locale={locale} assessmentId={a.id} questions={questions} />
          </Panel>
          {questions.some((q) => q.type === "essay") && (
            <Panel>
              <h2 className="text-ink mb-4 text-lg font-black">
                {locale === "ar" ? "تصحيح إجابات الأسئلة المقالية" : "Essay Answers Grading"}
              </h2>
              <EssayGradingList locale={locale} items={await loadEssayResponses(user, a.id)} />
            </Panel>
          )}
        </>
      ) : (
        <Link href={`/${locale}/teach/grading`} className="text-primary text-sm font-bold">
          {t.grading} →
        </Link>
      )}
    </TeachShell>
  );
}
