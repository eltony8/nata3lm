import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadAdminProducts } from "@/server/modules/commerce/controller/commerce.queries";
import { loadManagedCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminProductsClient } from "@/components/commerce/AdminProductsClient";

type Props = {
  params: Promise<{ locale: string }>;
};

export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.products.title}`,
  };
}

export default async function AdminProductsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const user = await requireUser(locale, `/${locale}/admin/products`);
  if (!can(user, "commerce.manage")) notFound();

  const [dict, theme, rawProducts, managedCourses] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadAdminProducts(user),
    loadManagedCourses(user),
  ]);

  const courses = managedCourses.map((c) => ({
    id: c.id,
    titleAr: c.titleAr,
    titleEn: c.titleEn,
    slug: c.slug,
  }));

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/products`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="py-6 sm:py-8">
        <AdminProductsClient locale={locale} dict={dict} products={rawProducts} courses={courses} />
      </div>
    </AppShell>
  );
}
