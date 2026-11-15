import type { CourseGridProps } from "../../contracts";
import { CourseCard } from "./CourseCard";

export function CourseGrid({ courses, emptyMessage, locale, dict, options }: CourseGridProps) {
  if (courses.length === 0) {
    return (
      <div className="border-line bg-surface flex flex-col items-center justify-center rounded-[var(--radius-card)] border p-12 text-center">
        <div className="bg-surface-2 text-muted mb-3.5 flex size-14 items-center justify-center rounded-full">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
            <path d="M6 6h10" />
            <path d="M6 10h10" />
          </svg>
        </div>
        <p className="text-muted text-sm font-semibold">{emptyMessage ?? dict.catalog.noCourses}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} locale={locale} dict={dict} options={options} />
      ))}
    </div>
  );
}
