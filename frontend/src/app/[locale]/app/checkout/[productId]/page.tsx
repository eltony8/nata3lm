import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import {
  loadProduct,
  loadBankDetails,
  loadQuote,
  loadPaymobAvailable,
} from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../../nav-helper";
import { CheckoutClient } from "@/components/commerce/CheckoutClient";

type Props = {
  params: Promise<{ locale: string; productId: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, productId } = await params;
  if (!isLocale(locale)) return {};
  const [dict, product] = await Promise.all([getDictionary(locale), loadProduct(productId)]);
  if (!product) return {};
  const title = locale === "ar" ? product.titleAr : product.titleEn;
  return {
    title: `${dict.checkout.title} - ${title}`,
  };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale, productId } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/app/checkout/${productId}`);
  const [dict, theme, product, bankDetails, quoteRes] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadProduct(productId),
    loadBankDetails(),
    loadQuote(productId, "full").catch(() => null),
  ]);

  if (!product || !product.active || !quoteRes) {
    notFound();
  }

  const { AppShell } = await loadSlots(theme.id);
  const paymobOn = loadPaymobAvailable();
  const base = { locale, dict, options: theme.options };
  const { nav, isAdmin } = getAppNav(user, locale, dict, `/${locale}/app/checkout/${productId}`);

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <CheckoutClient
          locale={locale}
          dict={dict}
          product={product}
          initialQuote={quoteRes.quote}
          bankDetails={bankDetails}
          paymobEnabled={paymobOn}
        />
      </div>
    </AppShell>
  );
}
