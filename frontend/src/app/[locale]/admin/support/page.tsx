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
import { SupportHelpdesk } from "./support-helpdesk";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  const title =
    (dict.admin as { support?: { title?: string } })?.support?.title ??
    (locale === "ar" ? "مركز الدعم والمحادثات" : "Support Helpdesk");
  return { title: `${title} - ${dict.brand}` };
}

async function AdminSupportContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/support`);
  if (!can(user, "users.view")) {
    notFound();
  }

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/support`);
  const base = { locale, dict, options: theme.options, capabilities };
  const isAr = locale === "ar";

  const t = (dict.admin as { support?: Record<string, string> })?.support ?? {};

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">
            {t.title || (isAr ? "مركز الدعم والمحادثات" : "Support Helpdesk")}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {t.subtitle ||
              (isAr
                ? "متابعة استفسارات الطلاب، تذاكر الدفع، والدعم الفني السريع"
                : "Manage student inquiries, billing tickets, and technical support")}
          </p>
        </div>

        <SupportHelpdesk dict={dict as Record<string, unknown>} locale={locale} />
      </div>
    </AppShell>
  );
}

export default async function AdminSupportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="text-muted min-h-screen p-8 text-center">Loading...</div>}>
      <AdminSupportContent locale={locale} />
    </Suspense>
  );
}
