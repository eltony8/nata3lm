import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import {
  loadMyOrders,
  loadBankDetails,
  loadReceiptUrl,
  loadPaymobAvailable,
} from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { PaymentsClient, type OrderItem } from "@/components/commerce/PaymentsClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.payments.title,
  };
}

export default async function PaymentsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/app/payments`);
  const [dict, theme, rawOrders, bankDetails] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadMyOrders(user),
    loadBankDetails(),
  ]);

  // Enrich payments with signed receipt URLs for student viewing
  const orders: OrderItem[] = await Promise.all(
    rawOrders.map(async (order) => {
      const enrichedPayments = await Promise.all(
        order.payments.map(async (p) => {
          const receiptUrl = await loadReceiptUrl(user, p.id).catch(() => null);
          return {
            ...p,
            receiptUrl,
          };
        }),
      );
      return {
        ...order,
        payments: enrichedPayments,
      };
    }),
  );

  const { AppShell } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const { nav, isAdmin } = getAppNav(user, locale, dict, `/${locale}/app/payments`);

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <PaymentsClient
          locale={locale}
          dict={dict}
          orders={orders}
          bankDetails={bankDetails}
          paymobEnabled={loadPaymobAvailable()}
        />
      </div>
    </AppShell>
  );
}
