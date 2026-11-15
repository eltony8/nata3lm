import Link from "next/link";

export type OutlineLesson = {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  isFreePreview: boolean;
  estimatedMinutes: number | null;
  locked: boolean;
  current: boolean;
};

export type OutlineUnit = {
  id: string;
  titleAr: string;
  titleEn: string;
  lessons: OutlineLesson[];
};

export function LessonOutline({
  units,
  courseSlug,
  locale,
  done = [],
}: {
  units: OutlineUnit[];
  courseSlug: string;
  locale: string;
  /** T-013: ids of lessons the viewer completed (shows a tick). */
  done?: string[];
}) {
  return (
    <div className="space-y-4">
      {units.map((unit, uIdx) => (
        <div key={unit.id} className="space-y-1.5">
          <h3 className="text-muted px-2 text-[11px] font-extrabold tracking-wider uppercase">
            {uIdx + 1}. {locale === "ar" ? unit.titleAr : unit.titleEn}
          </h3>

          <ul className="space-y-1">
            {unit.lessons.map((lesson) => {
              const title = locale === "ar" ? lesson.titleAr : lesson.titleEn;
              const href = lesson.locked
                ? `/${locale}/courses/${courseSlug}`
                : `/${locale}/learn/${courseSlug}/${lesson.slug}`;

              return (
                <li key={lesson.id}>
                  <Link
                    href={href}
                    data-locked={lesson.locked ? "true" : undefined}
                    aria-current={lesson.current ? "page" : undefined}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold no-underline transition-all ${
                      lesson.current
                        ? "bg-primary text-primary-ink font-bold shadow-xs"
                        : lesson.locked
                          ? "text-muted hover:bg-surface-2 opacity-80"
                          : "text-ink hover:bg-surface-2"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span aria-hidden={!done.includes(lesson.id) || undefined}>
                        {lesson.locked ? "🔒" : lesson.current ? "▶" : done.includes(lesson.id) ? "✅" : "📄"}
                      </span>
                      {done.includes(lesson.id) && (
                        <span className="sr-only">{locale === "ar" ? "خلّصته" : "Done"}</span>
                      )}
                      <span className="truncate">{title}</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {lesson.isFreePreview && !lesson.current && (
                        <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5 text-[10px] font-bold">
                          {locale === "ar" ? "مجاني" : "Free"}
                        </span>
                      )}
                      {lesson.estimatedMinutes && (
                        <span className="text-[10px] opacity-70">
                          {lesson.estimatedMinutes} {locale === "ar" ? "د" : "m"}
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
