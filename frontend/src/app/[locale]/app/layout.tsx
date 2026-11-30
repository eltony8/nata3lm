import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../nav-helper";

async function AppShellWrapper({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const user = await requireUser(locale, `/${locale}/app`);
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/app`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      {children}
    </AppShell>
  );
}

export default async function AppLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <AppShellWrapper locale={locale}>{children}</AppShellWrapper>
    </Suspense>
  );
}
