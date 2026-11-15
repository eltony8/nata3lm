import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getCurrentUser } from "@/server/auth/session";
import { loadCourseAssessments } from "@/server/modules/assessments/controller/assessments.queries";
import { assessmentText } from "./text";
import { formatDateTime } from "./format";
import { Chip } from "./Panel";

/**
 * "الاختبارات والواجبات" on the course page (T-010). Request-time (reads the session): render it
 * inside <Suspense>. Shows nothing to visitors who aren't enrolled (the list is filtered on the server).
 */
export async function CourseAssessments({ locale, courseId }: { locale: Locale; courseId: string }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const list = await loadCourseAssessments(user, courseId).catch(() => []);
  if (!list.length) return null;
  const t = assessmentText(locale);

  return (
    <section id="assessments" aria-labelledby="assessments-title" className="mt-8 space-y-3">
      <h2 id="assessments-title" className="font-display text-ink border-line border-b pb-3 text-xl font-bold">
        {t.section}
      </h2>
      <ul className="flex flex-col gap-3">
        {list.map((a) => {
          const title = locale === "ar" ? a.titleAr : a.titleEn;
          const state = a.window;
          const left = a.maxAttempts === null ? null : Math.max(0, a.maxAttempts - a.attemptsUsed);
          return (
            <li key={a.id}>
              <Link
                href={`/${locale}/app/assessments/${a.id}`}
                className="border-line bg-surface hover:border-primary flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 no-underline transition-colors sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Chip tone="primary">{t.kind[a.kind]}</Chip>
                    <Chip tone={state === "open" ? "ok" : "muted"}>
                      {state === "open" ? t.open : state === "not_open" ? t.notOpen : t.closed}
                    </Chip>
                  </span>
                  <span className="text-ink font-bold">{title}</span>
                  <span className="text-muted text-xs">
                    {a.timeLimitSec ? `⏱ ${t.minutes(Math.round(a.timeLimitSec / 60))} · ` : ""}
                    {a.closesAt ? `${t.closesAt}: ${formatDateTime(a.closesAt, locale)}` : ""}
                  </span>
                </span>
                <span className="text-muted flex flex-wrap items-center gap-2 text-xs">
                  {a.kind === "assignment" ? (
                    a.submission ? (
                      <Chip tone={a.submission.graded ? "ok" : "primary"}>
                        {a.submission.graded ? `${t.graded}: ${a.submission.score}` : t.submitted}
                      </Chip>
                    ) : null
                  ) : (
                    <>
                      {a.best !== null && (
                        <span>
                          {t.best}: <bdi className="text-ink font-bold">{a.best}</bdi>
                        </span>
                      )}
                      <span>{left === null ? t.unlimited : left > 0 ? t.attemptsLeft(left) : t.noAttemptsLeft}</span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
