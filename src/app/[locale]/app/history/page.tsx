import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadHistory } from "@/server/modules/engagement/controller/engagement.queries";
import { LessonLinkList } from "@/components/engagement/LessonLinkList";
import { ClearHistoryButton } from "@/components/engagement/ClearHistoryButton";
import { formatDateTime } from "@/components/assessment/format";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function HistoryPage({ params }: Props) {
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
  const user = await requireUser(locale, `/${locale}/app/history`);
  // Cleared history keeps progress but sets the time to 1970: hide those.
  const rows = (await loadHistory(user)).filter((r) => new Date(r.viewedAt).getFullYear() > 1970);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-ink text-2xl font-black">↺ {ar ? "اللي شفته" : "History"}</h1>
        {rows.length > 0 && <ClearHistoryButton locale={locale} />}
      </div>
      <LessonLinkList
        locale={locale}
        rows={rows}
        empty={ar ? "لسه مافتحتش أي درس." : "You haven't opened a lesson yet."}
        meta={(_, i) => (
          <>
            {formatDateTime(rows[i].viewedAt, locale)}
            {rows[i].completed ? (ar ? " · ✓ خلّصته" : " · ✓ done") : ""}
          </>
        )}
      />
    </div>
  );
}
