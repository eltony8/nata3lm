import Image from "next/image";
import Link from "next/link";
import { formatSar } from "@shared/money";
import type { CourseCardProps } from "../../contracts";

const COVERS = [
  "/media/code-screen.webp",
  "/media/library-lights.webp",
  "/media/python-book.webp",
  "/media/dictionary.webp",
  "/media/library-aisle.webp",
];

/** The same subject always gets the same photo. */
function coverFor(slug: string) {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COVERS[hash % COVERS.length];
}

/** Subject card: a deep green cover with the code and shapes, the teacher, the title and the price. */
export function CourseCard({ course, locale, dict, href }: CourseCardProps) {
  const ar = locale === "ar";
  const target = href ?? `/${locale}/courses/${course.slug}`;
  const title = ar ? course.titleAr : course.titleEn;
  const place = ar ? course.universityNameAr : course.universityNameEn;
  const lessonWord = course.lessonCount === 1 ? dict.catalog.lesson : dict.catalog.lessons;
  const price = course.priceHalalas ?? null;

  return (
    <Link
      href={target}
      className="group lift bg-surface border-line flex flex-col overflow-hidden rounded-[var(--radius-card)] border no-underline"
    >
      <div className="bg-deep relative flex h-36 items-end justify-between overflow-hidden p-4 text-white">
        <Image
          src={coverFor(course.slug)}
          alt=""
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="zoom object-cover"
        />
        <span className="from-deep via-deep/55 to-deep/20 absolute inset-0 bg-gradient-to-t" aria-hidden="true" />
        <span className="waha-corner bg-signal absolute -end-6 -top-8 size-20 rounded-full" aria-hidden="true" />
        {course.code ? (
          <span className="font-display relative text-2xl font-black" dir="ltr">
            {course.code}
          </span>
        ) : (
          <svg
            className="relative size-9"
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
          <span className="text-deep relative rounded-full bg-white px-2.5 py-1 text-xs font-bold">
            {dict.catalog.freePreviewBadge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        {course.teacher && (
          <div className="flex items-center gap-2">
            {course.teacher.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={course.teacher.image} alt="" className="size-8 rounded-full object-cover" />
            ) : (
              <span
                className="bg-primary-soft text-primary grid size-8 place-items-center rounded-full text-xs font-bold"
                aria-hidden="true"
              >
                {course.teacher.name.slice(0, 1)}
              </span>
            )}
            <span className="min-w-0">
              <span className="text-ink block truncate text-sm font-semibold">{course.teacher.name}</span>
              {place && <span className="text-muted block truncate text-xs">{place}</span>}
            </span>
          </div>
        )}
        {!course.teacher && place && <span className="text-muted text-xs font-semibold">{place}</span>}
        <h3 className="font-display text-ink group-hover:text-primary mt-1 line-clamp-2 text-lg leading-snug font-bold">
          {title}
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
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
            <span className="text-primary text-sm font-bold">{ar ? "اعرف المزيد" : "Learn more"}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
