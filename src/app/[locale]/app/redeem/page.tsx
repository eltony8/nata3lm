import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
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

  const user = await requireUser(locale, `/${locale}/app/redeem`);
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);

  const { AppShell } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };
  const { nav, isAdmin } = getAppNav(user, locale, dict, `/${locale}/app/redeem`);

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-8 sm:py-12">
        <RedeemClient locale={locale} dict={dict} />
      </div>
    </AppShell>
  );
}
