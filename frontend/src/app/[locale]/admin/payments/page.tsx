import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadPaymentsInbox, loadReceiptUrl } from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminPaymentsClient, type AdminPaymentItem } from "@/components/commerce/AdminPaymentsClient";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.payments.title}`,
  };
}

export default async function AdminPaymentsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/admin/payments`);
  if (!can(user, "commerce.manage")) notFound();

  const sp = await searchParams;
  const status = sp.status === "approved" || sp.status === "rejected" ? sp.status : "pending_review";

  const [dict, theme, rawPayments] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadPaymentsInbox(user, status),
  ]);

  const payments: AdminPaymentItem[] = await Promise.all(
    rawPayments.map(async (p) => {
      const receiptUrl = await loadReceiptUrl(user, p.id).catch(() => null);
      return {
        ...p,
        receiptUrl,
      };
    }),
  );

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/payments`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <AdminPaymentsClient locale={locale} dict={dict} payments={payments} currentStatus={status} />
      </div>
    </AppShell>
  );
}
