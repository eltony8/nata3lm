import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { getCurrentUser } from "@/server/auth/session";
import {
  loadCourseProgress,
  loadIsFavorite,
  loadLessonQuestions,
} from "@/server/modules/engagement/controller/engagement.queries";
import { formatDateTime } from "@/components/assessment/format";
import { LessonProgressBar } from "./LessonProgressBar";
import { HideButton, QaForm } from "./QaForms";

/**
 * Under the lesson (T-013): progress + favorite for signed-in viewers, and the lesson's Q&A
 * (FR-092, RULE-013) for enrolled students and staff. Request-time: render inside <Suspense>.
 */
export async function LessonEngagement({
  locale,
  lessonId,
  courseId,
  signInHref,
  courseHref,
}: {
  locale: Locale;
  lessonId: string;
  courseId: string;
  signInHref: string;
  courseHref: string;
}) {
  const ar = locale === "ar";
  const user = await getCurrentUser();
  if (!user)
    return (
      <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-4 text-sm">
        <Link href={signInHref} className="text-primary font-bold">
          {ar ? "سجّل دخول" : "Sign in"}
        </Link>{" "}
        {ar ? "عشان تحفظ تقدمك وتسأل في الدرس." : "to save your progress and ask questions."}
      </p>
    );

  const [progress, fav, qa] = await Promise.all([
    loadCourseProgress(user, courseId),
    loadIsFavorite(user, lessonId),
    loadLessonQuestions(user, lessonId).catch(() => null),
  ]);
  const done = progress.lessons.find((l) => l.lessonId === lessonId)?.completed ?? false;

  return (
    <div className="flex flex-col gap-6">
      <LessonProgressBar
        locale={locale}
        lessonId={lessonId}
        initialDone={done}
        initialFavorite={fav}
        coursePercent={progress.percent}
      />

      <section id="qa" aria-labelledby="qa-title" className="flex flex-col gap-4">
        <h2 id="qa-title" className="font-display text-ink text-xl font-black">
          {ar ? "أسئلة الطلاب" : "Questions"}
          {qa ? <span className="text-muted ms-2 text-sm font-medium">({qa.questions.length})</span> : null}
        </h2>
        {!qa ? (
          <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-4 text-sm">
            {ar ? "اشترك في المادة عشان تشوف الأسئلة وتسأل." : "Enroll in the course to see and ask questions."}{" "}
            <Link href={courseHref} className="text-primary font-bold">
              {ar ? "صفحة المادة" : "Course page"}
            </Link>
          </p>
        ) : (
          <>
            <div className="border-line bg-surface rounded-[var(--radius-card)] border p-4">
              <QaForm locale={locale} mode="ask" lessonId={lessonId} />
            </div>
            {qa.questions.length === 0 ? (
              <p className="text-muted text-sm">{ar ? "مفيش أسئلة لسه. كن أول واحد يسأل." : "No questions yet."}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {qa.questions.map((q) => (
                  <li
                    key={q.id}
                    id={`q-${q.id}`}
                    className={`border-line bg-surface scroll-mt-24 rounded-[var(--radius-card)] border p-4 ${q.hidden ? "opacity-60" : ""}`}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <b className="text-ink">{q.authorName}</b>
                      {q.mine && (
                        <span className="bg-primary-soft text-primary rounded-full px-2 py-0.5 font-bold">
                          {ar ? "سؤالك" : "Your question"}
                        </span>
                      )}
                      {q.hidden && <span className="text-muted">({ar ? "مخفي" : "hidden"})</span>}
                      <span className="text-muted">{formatDateTime(q.createdAt, locale)}</span>
                      {qa.canModerate && (
                        <span className="ms-auto">
                          <HideButton locale={locale} target="question" id={q.id} hidden={q.hidden} />
                        </span>
                      )}
                    </div>
                    <p className="text-ink mt-2 text-sm whitespace-pre-line">{q.body}</p>
                    {q.answers.length > 0 && (
                      <ul className="border-line mt-3 flex flex-col gap-2 border-s-2 ps-3">
                        {q.answers.map((a) => (
                          <li key={a.id} className={a.hidden ? "opacity-60" : ""}>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <b className="text-ink">{a.authorName}</b>
                              {a.byStaff && (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                                  {ar ? "فريق المادة" : "Staff"}
                                </span>
                              )}
                              <span className="text-muted">{formatDateTime(a.createdAt, locale)}</span>
                              {qa.canModerate && (
                                <span className="ms-auto">
                                  <HideButton locale={locale} target="answer" id={a.id} hidden={a.hidden} />
                                </span>
                              )}
                            </div>
                            <p className="text-ink mt-1 text-sm whitespace-pre-line">{a.body}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    {(qa.canModerate || q.mine) && !q.hidden && (
                      <div className="mt-3">
                        <QaForm locale={locale} mode="reply" questionId={q.id} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}
