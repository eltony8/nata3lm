import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadSettings } from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminSettingsClient } from "@/components/commerce/AdminSettingsClient";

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

  const [dict, theme, allSettings] = await Promise.all([getDictionary(locale), getActiveTheme(), loadSettings()]);

  const { AppShell } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const { nav, isAdmin } = getAppNav(user, locale, dict, `/${locale}/admin/settings`);

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <AdminSettingsClient
          locale={locale}
          dict={dict}
          initialBankDetails={allSettings.bank_details}
          initialGraceDays={allSettings.installment_grace_days}
          initialTermGraceDays={allSettings.term_grace_days}
          initialRefundWindow={allSettings.refund_window_days}
          initialDeviceLimit={allSettings.device_limit}
        />
      </div>
    </AppShell>
  );
}
