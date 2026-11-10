import Link from "next/link";
import type { CSSProperties } from "react";
import type { CourseCardProps } from "../../contracts";

export function CourseCard({ course, locale, dict, href }: CourseCardProps) {
  const targetHref = href ?? `/${locale}/courses/${course.slug}`;
  const title = locale === "ar" ? course.titleAr : course.titleEn;
  const summary = locale === "ar" ? course.summaryAr : course.summaryEn;
  const lessonWord =
    locale === "ar"
      ? course.lessonCount === 1
        ? dict.catalog.lesson
        : dict.catalog.lessons
      : course.lessonCount === 1
        ? dict.catalog.lesson
        : dict.catalog.lessons;

  return (
    <Link
      href={targetHref}
      style={{ "--c": course.color } as CSSProperties}
      className="border-line bg-surface hover:border-line-strong hover:bg-surface-2 group relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border p-5 no-underline transition-all focus-visible:outline-2"
    >
      <div className="absolute start-0 top-0 h-1.5 w-full" style={{ backgroundColor: "var(--c)" }} />
      <div>
        <div className="mb-3 flex items-center justify-between gap-2 pt-1">
          {course.code ? (
            <span
              className="text-ink inline-flex items-center rounded-[var(--radius-control)] px-2.5 py-1 text-xs font-bold"
              style={{ backgroundColor: "color-mix(in srgb, var(--c) 15%, transparent)" }}
            >
              {course.code}
            </span>
          ) : (
            <span />
          )}
          {course.termLabel ? <span className="text-muted text-xs font-medium">{course.termLabel}</span> : null}
        </div>
        <h3 className="font-display text-ink group-hover:text-primary text-xl font-bold transition-colors">{title}</h3>
        <p className="text-muted mt-2 line-clamp-2 text-sm leading-relaxed">{summary}</p>
      </div>

      <div className="border-line text-muted mt-5 flex items-center justify-between border-t pt-3 text-xs">
        <span className="font-medium">
          {course.lessonCount} {lessonWord}
        </span>
        {course.hasFreePreview && (
          <span className="bg-signal-soft text-signal-ink rounded-[var(--radius-control)] px-2.5 py-1 font-bold">
            {dict.catalog.freePreviewBadge}
          </span>
        )}
      </div>
    </Link>
  );
}
