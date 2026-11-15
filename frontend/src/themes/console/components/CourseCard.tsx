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
      style={{ "--c": course.color || "#70007C" } as CSSProperties}
      className="border-line bg-surface hover:border-primary group relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border p-4 no-underline shadow-xs transition-all hover:shadow-md"
    >
      <div>
        {/* Top Header line: Icon + Code / Kind badge */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-10 items-center justify-center rounded-xl bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
              <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            {course.code && (
              <span className="rounded-full bg-purple-100/70 px-2.5 py-0.5 text-[11px] font-bold text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
                {course.code}
              </span>
            )}
          </div>

          {course.hasFreePreview && (
            <span className="bg-signal-soft text-signal-ink rounded-full px-2.5 py-0.5 text-[10px] font-bold">
              {dict.catalog.freePreviewBadge}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="font-display text-ink group-hover:text-primary line-clamp-2 text-base font-bold transition-colors">
          {title}
        </h3>

        {/* Summary */}
        <p className="text-muted mt-1.5 line-clamp-2 text-xs leading-relaxed">{summary}</p>
      </div>

      {/* Progress / Status Strip at Bottom */}
      <div className="border-line/60 mt-4 border-t pt-3">
        <div className="text-muted mb-2 flex items-center justify-between text-[11px] font-medium">
          <span>
            {course.lessonCount} {lessonWord}
          </span>
          <span className="text-primary font-bold">{locale === "ar" ? "عرض المقرر ←" : "View course →"}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-purple-100 dark:bg-purple-950/50">
          <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600" />
        </div>
      </div>
    </Link>
  );
}
