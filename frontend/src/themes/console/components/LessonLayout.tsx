import Link from "next/link";
import type { LessonLayoutProps } from "../../contracts";

export function LessonLayout({
  outline,
  children,
  prevHref,
  nextHref,
  nextLocked,
  courseHref,
  courseTitle,
  dict,
  locale,
}: LessonLayoutProps) {
  const prevLabel = locale === "ar" ? "الدرس السابق" : "Previous Lesson";
  const nextLabel = locale === "ar" ? "الدرس التالي" : "Next Lesson";
  const backToCourseLabel = locale === "ar" ? "العودة للمقرر" : "Back to Course";

  return (
    <div className="bg-surface-2 flex min-h-screen flex-col">
      {/* Top Header bar */}
      <header className="border-line bg-surface sticky top-0 z-20 border-b px-4 py-3 shadow-2xs sm:px-6">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4">
          <Link
            href={courseHref}
            className="text-muted hover:text-ink flex items-center gap-2 text-xs font-bold no-underline transition-colors"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-purple-100 text-xs text-purple-800">
              ←
            </span>
            <span className="truncate">
              {backToCourseLabel}: {courseTitle}
            </span>
          </Link>

          {/* Mobile outline drawer toggle */}
          <div className="lg:hidden">
            <details className="group relative">
              <summary className="border-line bg-surface text-ink hover:bg-surface-2 flex cursor-pointer list-none items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold select-none [&::-webkit-details-marker]:hidden">
                <span>📚</span>
                <span>{dict.catalog.courseOutline}</span>
              </summary>
              <div className="border-line bg-surface fixed inset-x-4 top-14 z-50 max-h-[75vh] overflow-y-auto rounded-2xl border p-4 shadow-2xl">
                {outline}
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* Main container */}
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 items-start gap-6 p-4 sm:p-6">
        {/* Main Lesson Content */}
        <main className="border-line bg-surface min-w-0 flex-1 rounded-[var(--radius-card)] border p-5 shadow-xs sm:p-8">
          {children}

          {/* Prev / Next Navigation Footer */}
          <nav
            aria-label={locale === "ar" ? "التنقل بين الدروس" : "Lesson Navigation"}
            className="border-line mt-12 flex items-center justify-between gap-4 border-t pt-6"
          >
            {prevHref ? (
              <Link
                href={prevHref}
                className="border-line hover:border-primary text-ink hover:text-primary inline-flex min-h-[44px] items-center gap-2 rounded-full border px-6 text-xs font-bold no-underline transition-colors"
              >
                <span>{locale === "ar" ? "→" : "←"}</span>
                <span>{prevLabel}</span>
              </Link>
            ) : (
              <div />
            )}

            {nextHref ? (
              nextLocked ? (
                <Link
                  href={courseHref}
                  data-locked="true"
                  className="bg-surface-2 border-line text-muted hover:text-ink inline-flex min-h-[44px] items-center gap-2 rounded-full border px-6 text-xs font-bold no-underline transition-colors"
                >
                  <span>🔒</span>
                  <span>
                    {nextLabel} ({locale === "ar" ? "مغلق · اشترك للفتح" : "Locked"})
                  </span>
                </Link>
              ) : (
                <Link
                  href={nextHref}
                  className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center gap-2 rounded-full px-7 text-xs font-bold no-underline shadow-xs transition-opacity hover:opacity-90"
                >
                  <span>{nextLabel}</span>
                  <span>{locale === "ar" ? "←" : "→"}</span>
                </Link>
              )
            ) : (
              <Link
                href={courseHref}
                className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center gap-2 rounded-full px-7 text-xs font-bold no-underline shadow-xs transition-opacity hover:opacity-90"
              >
                <span>{locale === "ar" ? "تم إنهاء المقرر 🎉" : "Course Completed 🎉"}</span>
              </Link>
            )}
          </nav>
        </main>

        {/* Desktop Sticky Outline Sidebar */}
        <aside className="border-line bg-surface sticky top-16 hidden max-h-[calc(100vh-80px)] w-80 shrink-0 overflow-y-auto rounded-[var(--radius-card)] border p-5 shadow-xs lg:block">
          <h2 className="font-display text-ink mb-3 text-sm font-bold">{dict.catalog.courseOutline}</h2>
          {outline}
        </aside>
      </div>
    </div>
  );
}
