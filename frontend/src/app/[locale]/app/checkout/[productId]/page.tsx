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
  loadMoyasarAvailable,
} from "@/server/modules/commerce/controller/commerce.queries";
import { loadMyWallet } from "@/server/modules/commerce/controller/wallet.queries";
import { loadMyRewards } from "@/server/modules/loyalty/controller/loyalty.queries";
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
  const [dict, product, bankDetails, quoteRes, wallet, rewards] = await Promise.all([
    getDictionary(locale),
    loadProduct(productId),
    loadBankDetails(),
    loadQuote(productId, "full").catch(() => null),
    loadMyWallet(user),
    loadMyRewards(user).catch(() => null),
  ]);

  if (!product || !product.active || !quoteRes) {
    notFound();
  }

  const paymobOn = loadPaymobAvailable();
  const moyasarOn = loadMoyasarAvailable();

  return (
    <>
      <div className="py-6 sm:py-8">
        <CheckoutClient
          locale={locale}
          dict={dict}
          product={product}
          initialQuote={quoteRes.quote}
          bankDetails={bankDetails}
          paymobEnabled={paymobOn}
          moyasarEnabled={moyasarOn}
          walletBalance={Math.max(wallet.balance, 0)}
          points={
            rewards
              ? {
                  enabled: rewards.enabled,
                  balance: rewards.balance,
                  minRedeem: rewards.minRedeem,
                  pointsPerSar: rewards.pointsPerSar,
                }
              : undefined
          }
        />
      </div>
    </>
  );
}
