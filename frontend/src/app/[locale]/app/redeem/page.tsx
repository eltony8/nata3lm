import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { RedeemClient } from "@/components/commerce/RedeemClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: dict.redeem.title,
  };
}

export default async function RedeemPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  await requireUser(locale, `/${locale}/app/redeem`);
  const dict = await getDictionary(locale);

  return (
    <>
      <div className="py-8 sm:py-12">
        <RedeemClient locale={locale} dict={dict} />
      </div>
    </>
  );
}
