import type { CourseGridProps } from "../../contracts";
import { CourseCard } from "./CourseCard";

export function CourseGrid({ courses, emptyMessage, locale, dict, options }: CourseGridProps) {
  if (courses.length === 0) {
    return (
      <div className="border-line bg-surface rounded-[var(--radius-card)] border p-12 text-center shadow-xs">
        <p className="text-muted text-base">{emptyMessage ?? dict.catalog.noCourses}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} locale={locale} dict={dict} options={options} />
      ))}
    </div>
  );
}
