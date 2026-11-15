import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadNotificationPrefs, loadVapidPublicKey } from "@/server/modules/engagement/controller/engagement.queries";
import { NotificationSettings } from "@/components/engagement/NotificationSettings";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function NotificationSettingsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/app/settings/notifications`);
  const prefs = await loadNotificationPrefs(user);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-display text-ink text-2xl font-black">
        {locale === "ar" ? "إعدادات الإشعارات" : "Notification settings"}
      </h1>
      <NotificationSettings locale={locale} initial={prefs} vapidKey={loadVapidPublicKey()} />
    </div>
  );
}
