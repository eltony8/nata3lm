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
    <div className="flex min-h-screen flex-col bg-[#f8f6fc]">
      {/* Top Header bar */}
      <header className="sticky top-0 z-20 border-b border-purple-100 bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4">
          <Link
            href={courseHref}
            className="flex items-center gap-2 text-xs font-bold text-purple-900 no-underline transition-colors hover:text-purple-700"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-purple-100 text-xs text-purple-800">
              ←
            </span>
            <span className="truncate">
              {backToCourseLabel}: {courseTitle}
            </span>
          </Link>

          {/* Mobile outline drawer toggle */}
          <div className="lg:hidden">
            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-purple-200 bg-white px-4 py-1.5 text-xs font-bold text-purple-950 shadow-xs select-none [&::-webkit-details-marker]:hidden">
                <span>📚</span>
                <span>{dict.catalog.courseOutline}</span>
              </summary>
              <div className="fixed inset-x-4 top-14 z-50 max-h-[75vh] overflow-y-auto rounded-[20px] border border-purple-100 bg-white p-4 shadow-2xl">
                {outline}
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* Main container */}
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 items-start gap-6 p-4 sm:p-6">
        {/* Main Lesson Content */}
        <main className="min-w-0 flex-1 rounded-[22px] border border-purple-100 bg-white p-5 shadow-xs sm:p-8">
          {children}

          {/* Prev / Next Navigation Footer */}
          <nav
            aria-label={locale === "ar" ? "التنقل بين الدروس" : "Lesson Navigation"}
            className="mt-12 flex items-center justify-between gap-4 border-t border-purple-100 pt-6"
          >
            {prevHref ? (
              <Link
                href={prevHref}
                className="flex min-h-[44px] items-center gap-2 rounded-full border border-purple-200 bg-white px-5 py-2.5 text-xs font-bold text-purple-900 no-underline shadow-xs transition-colors hover:bg-purple-50"
              >
                <span className="rtl:rotate-180">←</span>
                <span>{prevLabel}</span>
              </Link>
            ) : (
              <span className="text-xs text-purple-300 select-none">{prevLabel}</span>
            )}

            {nextHref ? (
              nextLocked ? (
                // Locked: link to the course page to subscribe (same contract as the other themes).
                <Link
                  href={courseHref}
                  data-locked="true"
                  className="flex min-h-[44px] items-center gap-2 rounded-full border border-purple-100 bg-purple-50/50 px-5 py-2.5 text-xs font-bold text-purple-400 no-underline"
                >
                  <span aria-hidden="true">🔒</span>
                  <span>{nextLabel}</span>
                </Link>
              ) : (
                <Link
                  href={nextHref}
                  className="flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-purple-700 to-fuchsia-700 px-6 py-2.5 text-xs font-bold text-white no-underline shadow-md transition-all hover:from-purple-800 hover:to-fuchsia-800"
                >
                  <span>{nextLabel}</span>
                  <span className="rtl:rotate-180">→</span>
                </Link>
              )
            ) : (
              <span className="text-xs text-purple-300 select-none">{nextLabel}</span>
            )}
          </nav>
        </main>

        {/* Desktop Sidebar: Course Outline */}
        <aside className="sticky top-20 hidden w-80 shrink-0 rounded-[22px] border border-purple-100 bg-white p-5 shadow-xs lg:block">
          <h2 className="font-display mb-4 text-xs font-bold tracking-wider text-purple-950 uppercase">
            {dict.catalog.courseOutline}
          </h2>
          <div className="max-h-[calc(100vh-140px)] overflow-y-auto">{outline}</div>
        </aside>
      </div>
    </div>
  );
}
