import Link from "next/link";
import type { CSSProperties } from "react";
import type { CourseCardProps } from "../../contracts";

export function CourseCard({ course, locale, dict, href }: CourseCardProps) {
  const targetHref = href ?? `/${locale}/courses/${course.slug}`;
  const title = locale === "ar" ? course.titleAr : course.titleEn;
  const summary = locale === "ar" ? course.summaryAr : course.summaryEn;
  const lessonWord = course.lessonCount === 1 ? dict.catalog.lesson : dict.catalog.lessons;

  return (
    <Link
      href={targetHref}
      style={{ "--c": course.color || "#6B1D8B" } as CSSProperties}
      className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] border border-purple-100/80 bg-white p-5 no-underline shadow-xs transition-all hover:border-purple-300 hover:shadow-lg"
    >
      <div>
        {/* Top Header line: Icon + Code / Kind badge */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-purple-50 text-purple-700">
              <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            {course.code && (
              <span className="rounded-full bg-purple-100/80 px-2.5 py-0.5 text-[11px] font-bold text-purple-900">
                {course.code}
              </span>
            )}
          </div>

          {course.hasFreePreview && (
            <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10px] font-bold text-cyan-800">
              {dict.catalog.freePreviewBadge}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="font-display line-clamp-2 text-base font-bold text-purple-950 transition-colors group-hover:text-purple-700">
          {title}
        </h3>

        {/* Summary */}
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-purple-800/60">{summary}</p>
      </div>

      {/* Progress & Bottom Metadata matching LearnX image 4 */}
      <div className="mt-5 border-t border-purple-100/60 pt-3">
        <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-purple-600/70">
          <span>
            {course.lessonCount} {lessonWord}
          </span>
          <span className="font-bold text-purple-900">{locale === "ar" ? "ابدأ الآن ←" : "Start now →"}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-purple-100/70">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500" />
        </div>
      </div>
    </Link>
  );
}
