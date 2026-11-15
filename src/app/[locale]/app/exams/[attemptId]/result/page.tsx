import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadAttemptForRunner, loadAttemptResult } from "@/server/modules/assessments/controller/assessments.queries";
import { assessmentText, errorText, type AssessmentCopy } from "@/components/assessment/text";
import { errorCode, percent } from "@/components/assessment/format";
import { Chip, Notice, Panel } from "@/components/assessment/Panel";

export const instant = false;

type Props = { params: Promise<{ locale: string; attemptId: string }> };

export default async function ResultPage({ params }: Props) {
  const { locale, attemptId } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} attemptId={attemptId} />
    </Suspense>
  );
}

/** A response or answer as readable text, per question type. */
function describe(t: AssessmentCopy, type: string, data: unknown, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const d = (data ?? {}) as Record<string, string[] | string>;
  const list = (arr: unknown, from: string[]) =>
    Array.isArray(arr) ? arr.map((i) => from[i as number] ?? "?").join(" · ") : null;
  switch (type) {
    case "single":
      return (d.options as string[])?.[value as number] ?? null;
    case "multiple":
      return list(value, d.options as string[]);
    case "truefalse":
      return value === true ? t.trueLabel : value === false ? t.falseLabel : null;
    case "order":
      return Array.isArray(value)
        ? value.map((i, k) => `${k + 1}. ${(d.items as string[])[i as number]}`).join("  ")
        : null;
    case "match":
      return Array.isArray(value)
        ? (d.left as string[]).map((l, i) => `${l} → ${(d.right as string[])[value[i] as number] ?? "—"}`).join(" · ")
        : null;
    case "fill":
      return Array.isArray(value) ? value.join(" / ") : String(value);
  }
  return null;
}

async function Content({ locale, attemptId }: { locale: Locale; attemptId: string }) {
  const t = assessmentText(locale);
  const user = await requireUser(locale, `/${locale}/app/exams/${attemptId}/result`);
  let result;
  let meta;
  try {
    [result, meta] = await Promise.all([loadAttemptResult(user, attemptId), loadAttemptForRunner(user, attemptId)]);
  } catch (error) {
    return <Notice>{errorText(t, errorCode(error))}</Notice>;
  }
  const title = locale === "ar" ? meta.assessment.titleAr : meta.assessment.titleEn;
  const pct = percent(result.score, result.maxScore);
  const revealed = result.questions.some((q) => q.answer !== null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Panel className="text-center">
        <p className="text-muted text-sm font-bold">{title}</p>
        <h1 className="font-display text-ink mt-1 text-xl font-black">{t.result}</h1>
        <p className="text-ink mt-4 text-5xl font-black tabular-nums" aria-label={t.score}>
          <bdi>{pct}%</bdi>
        </p>
        <p className="text-muted mt-1 text-sm tabular-nums">
          <bdi>
            {result.score} / {result.maxScore}
          </bdi>
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Chip tone={result.passed ? "ok" : "bad"}>{result.passed ? t.passed : t.failed}</Chip>
          {result.autoSubmitted && <Chip>{t.autoSubmitted}</Chip>}
        </div>
        {!revealed && <p className="text-muted mt-4 text-sm">{t.answersHidden}</p>}
        <Link
          href={`/${locale}/app/assessments/${meta.assessment.id}`}
          className="text-primary mt-5 inline-block text-sm font-bold"
        >
          {t.backToAssessment}
        </Link>
      </Panel>

      <ol className="flex flex-col gap-3">
        {result.questions.map((q, i) => {
          const mine = describe(t, q.type, q.data, q.response);
          const right = q.answer !== null ? describe(t, q.type, q.data, q.answer) : null;
          return (
            <li key={q.id}>
              <Panel>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-muted text-xs font-bold">{t.question(i + 1, result.questions.length)}</p>
                  <Chip tone={q.correct ? "ok" : "bad"}>{q.correct ? `✓ ${t.correct}` : `✗ ${t.wrong}`}</Chip>
                </div>
                <p className="text-ink mt-2 font-bold" dir="ltr" lang="en">
                  {q.promptEn}
                </p>
                <p className="text-muted text-sm" lang="ar" dir="rtl">
                  {q.promptAr}
                </p>
                <p className="mt-3 text-sm">
                  <span className="text-muted">{t.yourAnswer}: </span>
                  <bdi className="text-ink font-bold" dir="ltr">
                    {mine ?? t.noAnswer}
                  </bdi>
                </p>
                {right && !q.correct && (
                  <p className="mt-1 text-sm">
                    <span className="text-muted">{t.correctAnswer}: </span>
                    <bdi className="font-bold text-emerald-700 dark:text-emerald-300" dir="ltr">
                      {right}
                    </bdi>
                  </p>
                )}
                {q.explanationAr && (
                  <div className="bg-surface-2 mt-3 rounded-[var(--radius-control)] p-3 text-sm" lang="ar" dir="rtl">
                    <span className="text-ink font-bold">{t.explanation}: </span>
                    {q.explanationAr}
                  </div>
                )}
              </Panel>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
