import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";

export type LessonRow = {
  lessonId: string;
  lessonSlug: string;
  lessonTitleAr: string;
  lessonTitleEn: string;
  courseSlug: string;
  courseTitleAr: string;
  courseTitleEn: string;
};

/** List of lessons linking to the player (favorites, history). */
export function LessonLinkList({
  locale,
  rows,
  empty,
  meta,
}: {
  locale: Locale;
  rows: LessonRow[];
  empty: string;
  meta?: (row: LessonRow, i: number) => ReactNode;
}) {
  const ar = locale === "ar";
  if (!rows.length)
    return (
      <p className="text-muted border-line bg-surface rounded-[var(--radius-card)] border p-8 text-center text-sm">
        {empty}
      </p>
    );
  return (
    <ul className="border-line bg-surface overflow-hidden rounded-[var(--radius-card)] border">
      {rows.map((r, i) => (
        <li key={r.lessonId} className="border-line border-b last:border-0">
          <Link
            href={`/${locale}/learn/${r.courseSlug}/${r.lessonSlug}`}
            className="hover:bg-surface-2 flex flex-col gap-0.5 px-4 py-3 no-underline"
          >
            <span className="text-ink text-sm font-bold">{ar ? r.lessonTitleAr : r.lessonTitleEn}</span>
            <span className="text-muted text-xs">
              {ar ? r.courseTitleAr : r.courseTitleEn}
              {meta ? <> · {meta(r, i)}</> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
