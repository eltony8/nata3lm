import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { canEnterAdmin } from "@/server/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";

async function AppShellWrapper({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const user = await requireUser(locale, `/${locale}/app`);
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  const nav = [
    { href: `/${locale}/app`, label: dict.app.nav.home },
    { href: `/${locale}/app/onboarding`, label: dict.app.nav.onboarding },
    { href: `/${locale}/app/devices`, label: dict.app.nav.devices },
  ];

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={canEnterAdmin(user)}>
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
