import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { loadBankDetails, loadPaymobAvailable } from "@/server/modules/commerce/controller/commerce.queries";
import { loadMyWallet } from "@/server/modules/commerce/controller/wallet.queries";
import { WalletClient } from "@/components/commerce/WalletClient";

type Props = { params: Promise<{ locale: string }> };

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "en" ? "My wallet" : "محفظتي" };
}

export default async function WalletPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await requireUser(locale, `/${locale}/app/wallet`);
  const [wallet, bankDetails] = await Promise.all([loadMyWallet(user), loadBankDetails()]);
  return (
    <div className="py-6 sm:py-8">
      <WalletClient locale={locale} wallet={wallet} bankDetails={bankDetails} cardEnabled={loadPaymobAvailable()} />
    </div>
  );
}
