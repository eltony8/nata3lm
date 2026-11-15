import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { listNotifications } from "@/server/services/notifications.service";
import { db } from "@/server/db/client";
import { formatDateTime } from "@/components/assessment/format";
import { MarkAllReadButton } from "@/components/engagement/MarkAllReadButton";

export const instant = false;

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ before?: string }> };

export default async function NotificationsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<{ before?: string }> }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/notifications`);
  const { before } = await searchParams;
  const page = await listNotifications(db(), user, {
    before: before && /^\d+$/.test(before) ? Number(before) : undefined,
    limit: 30,
  });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-ink text-2xl font-black">{ar ? "الإشعارات" : "Notifications"}</h1>
        <div className="flex items-center gap-3">
          {page.unread > 0 && <MarkAllReadButton locale={locale} />}
          <Link href={`/${locale}/app/settings/notifications`} className="text-primary text-sm font-bold">
            {ar ? "إعدادات الإشعارات" : "Settings"}
          </Link>
        </div>
      </div>
      {page.items.length === 0 ? (
        <p className="text-muted border-line bg-surface rounded-[var(--radius-card)] border p-8 text-center text-sm">
          {ar ? "مفيش إشعارات لسه." : "No notifications yet."}
        </p>
      ) : (
        <ul className="border-line bg-surface overflow-hidden rounded-[var(--radius-card)] border">
          {page.items.map((n) => {
            const body = (
              <>
                <span className="text-ink block text-sm font-bold">{ar ? n.titleAr : n.titleEn}</span>
                {(ar ? n.bodyAr : n.bodyEn) && (
                  <span className="text-muted block text-sm">{ar ? n.bodyAr : n.bodyEn}</span>
                )}
                <span className="text-muted block text-xs">{formatDateTime(n.createdAt, locale)}</span>
              </>
            );
            return (
              <li key={n.id} className={`border-line border-b last:border-0 ${n.readAt ? "" : "bg-primary-soft"}`}>
                {n.link ? (
                  <Link href={`/${locale}${n.link}`} className="hover:bg-surface-2 block px-4 py-3 no-underline">
                    {body}
                  </Link>
                ) : (
                  <div className="px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {page.nextBefore && (
        <Link
          href={`/${locale}/app/notifications?before=${page.nextBefore}`}
          className="text-primary self-center text-sm font-bold"
        >
          {ar ? "أقدم" : "Older"}
        </Link>
      )}
    </div>
  );
}
