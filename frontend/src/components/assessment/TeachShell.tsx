import type { ReactNode } from "react";
import type { Locale } from "@shared/i18n";
import type { CurrentUser } from "@/server/auth/session";
import { getDictionary } from "@/i18n/dictionaries";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "@/app/[locale]/nav-helper";

/** The themed app shell for teacher pages outside `/app` (same as the course editor uses). */
export async function TeachShell({
  locale,
  user,
  path,
  children,
}: {
  locale: Locale;
  user: CurrentUser;
  path: string;
  children: ReactNode;
}) {
  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, path);
  return (
    <AppShell
      locale={locale}
      dict={dict}
      options={theme.options}
      user={{ name: user.name, email: user.email }}
      nav={nav}
      isAdmin={isAdmin}
      capabilities={capabilities}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-5">{children}</div>
    </AppShell>
  );
}
