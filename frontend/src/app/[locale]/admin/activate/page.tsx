import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadAdminUsers } from "@/server/modules/users/controller/account.queries";
import { loadAdminProducts } from "@/server/modules/commerce/controller/commerce.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminActivateClient } from "@/components/commerce/AdminActivateClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.manualActivate.title}`,
  };
}

export default async function AdminActivatePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/admin/activate`);
  if (!can(user, "commerce.manage")) notFound();

  const [dict, theme, usersData, rawProducts] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadAdminUsers(user, { page: "1" }),
    loadAdminProducts(user),
  ]);

  const users = usersData.items.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
  }));

  const products = rawProducts.map((p) => ({
    id: p.id,
    titleAr: p.titleAr,
    titleEn: p.titleEn,
  }));

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/activate`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <AdminActivateClient locale={locale} dict={dict} users={users} products={products} />
      </div>
    </AppShell>
  );
}
