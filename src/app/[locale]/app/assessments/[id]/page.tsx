import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadAssessmentOverview } from "@/server/modules/assessments/controller/assessments.queries";
import { assessmentText, errorText } from "@/components/assessment/text";
import { errorCode, formatDateTime, percent } from "@/components/assessment/format";
import { Chip, Notice, Panel } from "@/components/assessment/Panel";
import { AssignmentForm, StartAttemptButton, SubmissionFileButton } from "@/components/assessment/StudentActions";

export const instant = false;

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function AssessmentPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} id={id} />
    </Suspense>
  );
}

async function Content({ locale, id }: { locale: Locale; id: string }) {
  const t = assessmentText(locale);
  const user = await requireUser(locale, `/${locale}/app/assessments/${id}`);
  let data;
  try {
    data = await loadAssessmentOverview(user, id);
  } catch (error) {
    return <Notice>{errorText(t, errorCode(error))}</Notice>;
  }
  const { assessment: a, course, window, attempts, openAttemptId, attemptsLeft, submission } = data;
  const title = locale === "ar" ? a.titleAr : a.titleEn;
  const courseTitle = course ? (locale === "ar" ? course.titleAr : course.titleEn) : "";
  const submitted = attempts.filter((x) => x.submittedAt);
  const canStart = window === "open" && (openAttemptId !== null || attemptsLeft === null || attemptsLeft > 0);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <nav className="text-muted text-sm">
        {course && (
          <Link href={`/${locale}/courses/${course.slug}#assessments`} className="hover:text-primary">
            {courseTitle}
          </Link>
        )}
      </nav>

      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="primary">{t.kind[a.kind]}</Chip>
          <Chip tone={window === "open" ? "ok" : "muted"}>
            {window === "open" ? t.open : window === "not_open" ? t.notOpen : t.closed}
          </Chip>
        </div>
        <h1 className="font-display text-ink mt-3 text-2xl font-black">{title}</h1>
        <dl className="text-muted mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {a.kind !== "assignment" && (
            <div>
              <dt className="inline">{t.questions(a.questionCount)}</dt>
            </div>
          )}
          {a.timeLimitSec && (
            <div>
              <dt className="inline">⏱ {t.minutes(Math.round(a.timeLimitSec / 60))}</dt>
            </div>
          )}
          {a.kind !== "assignment" && (
            <div>
              <dt className="inline">
                {attemptsLeft === null
                  ? t.unlimited
                  : attemptsLeft > 0
                    ? t.attemptsLeft(attemptsLeft)
                    : t.noAttemptsLeft}
              </dt>
            </div>
          )}
          {a.opensAt && (
            <div>
              {t.opensAt}: <time dateTime={new Date(a.opensAt).toISOString()}>{formatDateTime(a.opensAt, locale)}</time>
            </div>
          )}
          {a.closesAt && (
            <div>
              {a.kind === "assignment" ? t.deadline : t.closesAt}:{" "}
              <time dateTime={new Date(a.closesAt).toISOString()}>{formatDateTime(a.closesAt, locale)}</time>
            </div>
          )}
        </dl>
        {a.instructionsAr && (
          <div className="mt-5">
            <h2 className="text-ink text-sm font-bold">{t.instructions}</h2>
            <p className="text-ink mt-2 text-sm leading-relaxed whitespace-pre-line" lang="ar" dir="rtl">
              {a.instructionsAr}
            </p>
          </div>
        )}
        {a.kind !== "assignment" && canStart && (
          <div className="mt-6 flex flex-col gap-2">
            {a.kind === "exam" && !openAttemptId && <p className="text-muted text-sm">{t.startExamNote}</p>}
            <StartAttemptButton locale={locale} assessmentId={a.id} resume={openAttemptId !== null} />
          </div>
        )}
      </Panel>

      {a.kind !== "assignment" && submitted.length > 0 && (
        <Panel>
          <h2 className="text-ink text-base font-black">{t.result}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {submitted.map((x) => (
              <li
                key={x.id}
                className="border-line flex items-center justify-between gap-3 border-b pb-2 last:border-0"
              >
                <span className="text-muted text-sm">{formatDateTime(x.submittedAt, locale)}</span>
                <span className="flex items-center gap-3">
                  <bdi className="text-ink font-bold tabular-nums">
                    {x.score}/{x.maxScore} ({percent(x.score ?? 0, x.maxScore ?? 0)}%)
                  </bdi>
                  <Link href={`/${locale}/app/exams/${x.id}/result`} className="text-primary text-sm font-bold">
                    {t.openIt}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {a.kind === "assignment" && (
        <>
          {submission && (
            <Panel>
              <h2 className="text-ink text-base font-black">{t.yourSubmission}</h2>
              <p className="text-muted mt-1 text-sm">
                {t.submitted}: {formatDateTime(submission.submittedAt, locale)}
              </p>
              {submission.fileName && (
                <p className="mt-3 text-sm">
                  📎 <bdi dir="ltr">{submission.fileName}</bdi>{" "}
                  <SubmissionFileButton locale={locale} submissionId={submission.id} />
                </p>
              )}
              {submission.text && (
                <p className="bg-surface-2 text-ink mt-3 rounded-[var(--radius-control)] p-3 text-sm whitespace-pre-line">
                  {submission.text}
                </p>
              )}
              {submission.graded ? (
                <div className="mt-4">
                  <Chip tone="ok">{t.graded}</Chip>
                  <p className="text-ink mt-2 text-2xl font-black tabular-nums">
                    <bdi>
                      {submission.score}
                      {a.maxScore ? `/${a.maxScore}` : ""}
                    </bdi>
                  </p>
                  {submission.feedback && (
                    <>
                      <h3 className="text-ink mt-3 text-sm font-bold">{t.feedback}</h3>
                      <p className="text-ink mt-1 text-sm whitespace-pre-line">{submission.feedback}</p>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-muted mt-4 text-sm">{t.waitingGrade}</p>
              )}
            </Panel>
          )}
          {window === "open" && !submission?.graded && (
            <Panel>
              <AssignmentForm locale={locale} assessmentId={a.id} hasSubmission={Boolean(submission)} />
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
