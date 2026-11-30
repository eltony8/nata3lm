import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadAdminCatalog } from "@/server/modules/catalog/controller/catalog.queries";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { CatalogManager } from "./catalog-manager";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.admin.catalog.title} - ${dict.brand}` };
}

async function AdminCatalogContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/catalog`);
  if (!can(user, "catalog.manage")) {
    notFound();
  }

  const [dict, theme, catalogData] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadAdminCatalog(user),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/catalog`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.admin.catalog.title}</h1>
        </div>

        <CatalogManager
          universities={catalogData.universities}
          tracks={catalogData.tracks}
          locale={locale}
          dict={dict}
        />
      </div>
    </AppShell>
  );
}

export default async function AdminCatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <AdminCatalogContent locale={locale} />
    </Suspense>
  );
}
