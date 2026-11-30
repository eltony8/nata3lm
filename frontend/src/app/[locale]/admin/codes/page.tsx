import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadCodeBatches, loadAdminProducts } from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminCodesClient } from "@/components/commerce/AdminCodesClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.codes.title}`,
  };
}

export default async function AdminCodesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/admin/codes`);
  if (!can(user, "commerce.manage")) notFound();

  const [dict, theme, rawBatches, rawProducts] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadCodeBatches(user),
    loadAdminProducts(user),
  ]);

  const products = rawProducts.map((p) => ({
    id: p.id,
    titleAr: p.titleAr,
    titleEn: p.titleEn,
  }));

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/codes`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <AdminCodesClient locale={locale} dict={dict} batches={rawBatches} products={products} />
      </div>
    </AppShell>
  );
}
