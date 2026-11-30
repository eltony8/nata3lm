import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { ResellersManager } from "./resellers-manager";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  const title =
    (dict.admin as { resellers?: { title?: string } })?.resellers?.title ??
    (locale === "ar" ? "المكتبات وموزعو الكروت" : "Campus Resellers & Bookstores");
  return { title: `${title} - ${dict.brand}` };
}

async function AdminResellersContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/resellers`);
  if (!can(user, "commerce.manage")) {
    notFound();
  }

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/resellers`);
  const base = { locale, dict, options: theme.options, capabilities };
  const isAr = locale === "ar";

  const t = (dict.admin as { resellers?: Record<string, string> })?.resellers ?? {};

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">
            {t.title || (isAr ? "المكتبات وموزعو الكروت" : "Campus Resellers & Bookstores")}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {t.subtitle ||
              (isAr
                ? "إدارة شبكة الوكلاء والمكتبات الجامعية ومبيعات كروت الشحن"
                : "Manage bookstore networks, distributor scratch cards, and sales commissions")}
          </p>
        </div>

        <ResellersManager dict={dict as Record<string, unknown>} locale={locale} />
      </div>
    </AppShell>
  );
}

export default async function AdminResellersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="text-muted min-h-screen p-8 text-center">Loading...</div>}>
      <AdminResellersContent locale={locale} />
    </Suspense>
  );
}
