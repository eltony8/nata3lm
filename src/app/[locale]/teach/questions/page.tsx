import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadQaInbox } from "@/server/modules/engagement/controller/engagement.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { formatDateTime } from "@/components/assessment/format";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function QuestionsInboxPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const path = `/${locale}/teach/questions`;
  const user = await requireUser(locale, path);
  const inbox = await loadQaInbox(user);
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <h1 className="font-display text-ink text-2xl font-black">{ar ? "أسئلة الطلاب" : "Student questions"}</h1>
      <p className="text-muted text-sm">
        {ar
          ? "الأسئلة اللي لسه محدش من فريق المادة رد عليها، الأقدم الأول."
          : "Questions no staff member answered yet, oldest first."}
      </p>
      {inbox.length === 0 ? (
        <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-8 text-center text-sm">
          {ar ? "مفيش أسئلة مستنية رد. 🎉" : "No questions waiting. 🎉"}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {inbox.map((q) => (
            <li key={q.id}>
              <Link
                href={`/${locale}/learn/${q.courseSlug}/${q.lessonSlug}#q-${q.id}`}
                className="border-line bg-surface hover:border-primary block rounded-[var(--radius-card)] border p-4 no-underline"
              >
                <span className="text-muted block text-xs">
                  {ar ? q.courseTitleAr : q.courseTitleEn} · {ar ? q.lessonTitleAr : q.lessonTitleEn}
                </span>
                <span className="text-ink mt-1 line-clamp-3 block text-sm whitespace-pre-line">{q.body}</span>
                <span className="text-muted mt-2 block text-xs">
                  {q.authorName} · {formatDateTime(q.createdAt, locale)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </TeachShell>
  );
}
