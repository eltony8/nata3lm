import type { CourseGridProps } from "../../contracts";
import { CourseCard } from "./CourseCard";

export function CourseGrid({ courses, emptyMessage, locale, dict, options }: CourseGridProps) {
  if (courses.length === 0) {
    return (
      <div className="border-line bg-surface rounded-[var(--radius-card)] border border-dashed p-12 text-center lg:ps-72 lg:pe-8">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-purple-50 text-2xl text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
          🔍
        </div>
        <p className="font-display text-ink mt-3 text-base font-bold">{emptyMessage ?? dict.catalog.noCourses}</p>
        <p className="text-muted mt-1 text-xs">{dict.catalog.noSearchResults}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:ps-72 lg:pe-8">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} locale={locale} dict={dict} options={options} />
      ))}
    </div>
  );
}
