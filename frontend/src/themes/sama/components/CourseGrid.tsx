import type { CourseGridProps } from "../../contracts";
import { CourseCard } from "./CourseCard";

export function CourseGrid({ courses, emptyMessage, locale, dict, options }: CourseGridProps) {
  if (courses.length === 0) {
    return (
      <div className="border-line bg-surface rounded-[20px] border border-dashed p-12 text-center shadow-xs">
        <div className="bg-primary-soft text-primary mx-auto flex size-14 items-center justify-center rounded-full text-2xl">
          🔍
        </div>
        <p className="font-display text-ink mt-3 text-base font-bold">{emptyMessage ?? dict.catalog.noCourses}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} locale={locale} dict={dict} options={options} />
      ))}
    </div>
  );
}
