import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadSettings } from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminSettingsClient } from "@/components/commerce/AdminSettingsClient";
import { VideoSecurityForm } from "@/components/admin-commerce/forms";
import { loadVideoSecurity } from "@/server/modules/commerce/controller/admin-commerce.queries";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.settings.title}`,
  };
}

export default async function AdminSettingsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/admin/settings`);
  if (!can(user, "settings.manage")) notFound();

  const [dict, theme, allSettings, videoSecurity] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadSettings(),
    loadVideoSecurity(),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/settings`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="space-y-6 py-6 sm:py-8">
        <AdminSettingsClient
          locale={locale}
          dict={dict}
          initialBankDetails={allSettings.bank_details}
          initialGraceDays={allSettings.installment_grace_days}
          initialTermGraceDays={allSettings.term_grace_days}
          initialRefundWindow={allSettings.refund_window_days}
          initialDeviceLimit={allSettings.device_limit}
        />
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
          <h2 className="font-display text-ink mb-4 text-lg font-black">
            {locale === "ar" ? "🔒 حماية الفيديوهات من السرقة" : "🔒 Video protection"}
          </h2>
          <VideoSecurityForm locale={locale} initial={videoSecurity} />
        </div>
      </div>
    </AppShell>
  );
}
