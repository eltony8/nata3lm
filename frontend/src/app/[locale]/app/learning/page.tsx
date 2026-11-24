import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { loadMyLearning } from "@/server/modules/engagement/controller/engagement.queries";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function MyLearningPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/learning`);
  const courses = await loadMyLearning(user);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-ink text-2xl font-black">{ar ? "موادي" : "My subjects"}</h1>
        <nav className="flex gap-3 text-sm font-bold">
          <Link href={`/${locale}/app/favorites`} className="text-primary">
            ★ {ar ? "المفضلة" : "Favorites"}
          </Link>
          <Link href={`/${locale}/app/history`} className="text-primary">
            ↺ {ar ? "اللي شفته" : "History"}
          </Link>
        </nav>
      </div>

      {courses.length === 0 ? (
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-8 text-center">
          <p className="text-ink font-bold">{ar ? "لسه مااشتركتش في أي مادة." : "You haven't joined a subject yet."}</p>
          <Link
            href={`/${locale}/universities`}
            className="bg-primary text-primary-ink mt-4 inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
          >
            {ar ? "شوف المواد" : "Browse subjects"}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {courses.map((c) => {
            const title = ar ? c.titleAr : c.titleEn;
            const next = c.continueLesson;
            return (
              <li
                key={c.id}
                style={{ "--c": c.color } as CSSProperties}
                className="border-line bg-surface flex flex-col gap-3 rounded-[var(--radius-card)] border p-5"
              >
                <span className="h-1.5 w-12 rounded-full" style={{ background: "var(--c)" }} aria-hidden="true" />
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/${locale}/courses/${c.slug}`} className="text-ink text-lg font-black no-underline">
                    {title}
                  </Link>
                  {c.locked && (
                    <Link
                      href={`/${locale}/app/payments`}
                      className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-800 no-underline dark:bg-rose-950 dark:text-rose-200"
                    >
                      🔒 {ar ? "مقفولة: ادفع القسط" : "Locked: pay installment"}
                    </Link>
                  )}
                </div>
                <div>
                  <div className="text-muted mb-1 flex justify-between text-xs">
                    <span>
                      {c.completedLessons} / {c.totalLessons} {ar ? "درس" : "lessons"}
                    </span>
                    <bdi className="text-ink font-bold">{c.percent}%</bdi>
                  </div>
                  <div
                    className="bg-surface-2 h-2 overflow-hidden rounded-full"
                    role="progressbar"
                    aria-valuenow={c.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={ar ? `الإنجاز في ${title}` : `Progress in ${title}`}
                  >
                    <div className="bg-primary h-full rounded-full" style={{ width: `${c.percent}%` }} />
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-3">
                  {!c.locked && next && (
                    <Link
                      href={`/${locale}/learn/${c.slug}/${next.slug}`}
                      className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
                    >
                      {ar ? "كمّل" : "Continue"}: {ar ? next.titleAr : next.titleEn}
                    </Link>
                  )}
                  {!next && c.totalLessons > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        ✓ {ar ? "خلّصت المادة" : "Completed"}
                      </span>
                      <Link
                        href={`/${locale}/app/certificate/${c.slug}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--radius-control)] border border-amber-500/50 bg-amber-500/10 px-3.5 py-1 text-xs font-bold text-amber-900 no-underline transition hover:bg-amber-500/20 dark:text-amber-200"
                      >
                        🏆 {ar ? "شهادة الإتمام" : "Certificate"}
                      </Link>
                    </div>
                  )}
                  {c.groupLink && (
                    <a
                      href={c.groupLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary text-sm font-bold"
                    >
                      {ar ? "جروب المادة" : "Course group"} ↗
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
