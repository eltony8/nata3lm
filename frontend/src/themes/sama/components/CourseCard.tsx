import Link from "next/link";
import type { CSSProperties } from "react";
import { formatSar } from "@shared/money";
import type { CourseCardProps } from "../../contracts";

/**
 * Subject card: a cover in the subject's color with its code, then the university, the title,
 * the teacher, the size, and the price (with installments when offered).
 */
const LEGACY_DEFAULT = "#4338CA";

export function CourseCard({ course, locale, dict, href }: CourseCardProps) {
  const ar = locale === "ar";
  const target = href ?? `/${locale}/courses/${course.slug}`;
  const title = ar ? course.titleAr : course.titleEn;
  const place = ar ? course.universityNameAr : course.universityNameEn;
  const lessonWord = course.lessonCount === 1 ? dict.catalog.lesson : dict.catalog.lessons;
  const price = course.priceHalalas ?? null;
  // Subjects keep the old default color until a teacher picks one; show the theme's color instead.
  const color = !course.color || course.color.toUpperCase() === LEGACY_DEFAULT ? "var(--color-primary)" : course.color;

  return (
    <Link
      href={target}
      style={{ "--c": color } as CSSProperties}
      className="group border-line bg-surface hover:border-line-strong flex flex-col overflow-hidden rounded-[var(--radius-card)] border no-underline transition-shadow hover:shadow-lg"
    >
      <div
        className="relative flex h-32 items-end justify-between p-4 text-white"
        style={{
          backgroundColor: "var(--c)",
          backgroundImage: "radial-gradient(rgba(255,255,255,.18) 1.5px, transparent 1.5px)",
          backgroundSize: "16px 16px",
        }}
      >
        {course.code ? (
          <span className="font-display text-3xl font-black tracking-wide" dir="ltr">
            {course.code}
          </span>
        ) : (
          <svg
            className="size-10 opacity-90"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" strokeLinejoin="round" />
            <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" strokeLinejoin="round" />
          </svg>
        )}
        {course.hasFreePreview && (
          <span className="bg-signal text-ink rounded-full px-2.5 py-1 text-xs font-bold">
            {dict.catalog.freePreviewBadge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {place && <span className="text-muted text-xs font-semibold">{place}</span>}
        <h3 className="font-display text-ink group-hover:text-primary line-clamp-2 text-lg leading-snug font-bold">
          {title}
        </h3>
        {course.teacher && (
          <div className="flex items-center gap-2">
            {course.teacher.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={course.teacher.image} alt="" className="size-7 rounded-full object-cover" />
            ) : (
              <span
                className="bg-primary-soft text-primary grid size-7 place-items-center rounded-full text-xs font-bold"
                aria-hidden="true"
              >
                {course.teacher.name.slice(0, 1)}
              </span>
            )}
            <span className="text-ink text-sm">{course.teacher.name}</span>
          </div>
        )}
        <div className="border-line mt-auto flex items-end justify-between gap-2 border-t pt-3">
          <span className="text-muted text-sm">
            {course.lessonCount} {lessonWord}
          </span>
          {price !== null ? (
            <span className="text-end">
              {course.oldPriceHalalas && course.oldPriceHalalas > price && (
                <s className="text-muted me-1.5 text-xs">{formatSar(course.oldPriceHalalas, locale)}</s>
              )}
              <b className="text-ink">{price === 0 ? (ar ? "مجانًا" : "Free") : formatSar(price, locale)}</b>
              {course.installments && (
                <span className="text-primary block text-xs font-semibold">
                  {ar ? "أو على 3 دفعات" : "or 3 payments"}
                </span>
              )}
            </span>
          ) : (
            <span className="text-primary text-sm font-bold">{ar ? "اعرف أكتر" : "Learn more"}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
