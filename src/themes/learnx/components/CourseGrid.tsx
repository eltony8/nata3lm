import type { CourseGridProps } from "../../contracts";
import { CourseCard } from "./CourseCard";

export function CourseGrid({ courses, emptyMessage, locale, dict, options }: CourseGridProps) {
  if (courses.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-purple-200 bg-white p-12 text-center shadow-xs">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-purple-50 text-2xl text-purple-700">
          🔍
        </div>
        <p className="font-display mt-3 text-base font-bold text-purple-950">
          {emptyMessage ?? dict.catalog.noCourses}
        </p>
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
