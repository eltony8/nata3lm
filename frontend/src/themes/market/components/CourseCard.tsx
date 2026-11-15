import Link from "next/link";
import type { CSSProperties } from "react";
import type { CourseCardProps } from "../../contracts";

export function CourseCard({ course, locale, dict, href }: CourseCardProps) {
  const targetHref = href ?? `/${locale}/courses/${course.slug}`;
  const title = locale === "ar" ? course.titleAr : course.titleEn;
  const summary = locale === "ar" ? course.summaryAr : course.summaryEn;
  const lessonWord = course.lessonCount === 1 ? dict.catalog.lesson : dict.catalog.lessons;

  const kindLabel =
    course.kind === "university_subject"
      ? locale === "ar"
        ? "مقرر جامعي"
        : "University"
      : course.kind === "track_course"
        ? locale === "ar"
          ? "اختبار قياس"
          : "Track"
        : locale === "ar"
          ? "كورس عام"
          : "General";

  return (
    <Link
      href={targetHref}
      style={{ "--c": course.color || "var(--color-primary)" } as CSSProperties}
      className="border-line bg-surface hover:border-primary group relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border p-4 no-underline transition-all hover:shadow-sm focus-visible:outline-2"
    >
      {/* Dense color strip on top */}
      <div className="absolute start-0 top-0 h-1.5 w-full" style={{ backgroundColor: "var(--c)" }} />

      <div>
        {/* Code + kind / term meta row */}
        <div className="mb-2.5 flex items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            {course.code && (
              <span className="bg-surface-2 text-ink rounded-[var(--radius-control)] px-2 py-0.5 font-mono text-[11px] font-bold">
                {course.code}
              </span>
            )}
            <span className="text-muted truncate text-[11px] font-semibold">{kindLabel}</span>
          </div>
          {course.termLabel && <span className="text-muted shrink-0 text-[11px]">{course.termLabel}</span>}
        </div>

        {/* Title */}
        <h3 className="font-display text-ink group-hover:text-primary line-clamp-2 text-base leading-snug font-bold transition-colors">
          {title}
        </h3>

        {/* Summary (denser 2-line snippet) */}
        <p className="text-muted mt-1.5 line-clamp-2 text-xs leading-relaxed">{summary}</p>
      </div>

      {/* Footer Area: Lessons count + Free Preview badge + Price area placeholder */}
      <div className="border-line mt-4 border-t pt-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted text-[11px] font-medium">
            {course.lessonCount} {lessonWord}
          </span>
          {course.hasFreePreview && (
            <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5 text-[10px] font-bold">
              {dict.catalog.freePreviewBadge}
            </span>
          )}
        </div>

        {/* Price area placeholder (prices arrive in S5; clean space reserved) */}
        <div className="mt-2 flex min-h-[22px] items-center justify-between text-xs">
          <span className="text-primary text-xs font-bold">
            {/* When pricing lands in S5, formatted SAR goes here */}
          </span>
          <span className="text-primary text-[11px] font-bold opacity-0 transition-opacity group-hover:opacity-100">
            {locale === "ar" ? "عرض المقرر ←" : "View course →"}
          </span>
        </div>
      </div>
    </Link>
  );
}
