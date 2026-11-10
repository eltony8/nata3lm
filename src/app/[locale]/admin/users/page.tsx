import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadAdminUsers } from "@/server/loaders/account";
import { canEnterAdmin } from "@/server/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { UsersTable } from "./users-table";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/users">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    title: `${dict.admin.title} - ${dict.admin.users}`,
  };
}

async function AdminUsersContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser(locale, `/${locale}/admin/users`);
  if (!canEnterAdmin(user)) notFound();

  const sp = await searchParams;
  const q = typeof sp?.q === "string" ? sp.q : "";
  const page = typeof sp?.page === "string" ? sp.page : "1";

  const [dict, theme, usersData] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadAdminUsers(user, { q, page }),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const base = { locale, dict, options: theme.options };

  const nav = [
    { href: `/${locale}/app`, label: dict.app.nav.home },
    { href: `/${locale}/app/onboarding`, label: dict.app.nav.onboarding },
    { href: `/${locale}/app/devices`, label: dict.app.nav.devices },
  ];

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={true}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.admin.users}</h1>
        </div>

        <UsersTable
          users={usersData.items}
          total={usersData.total}
          page={usersData.page}
          pageSize={usersData.pageSize}
          query={q}
          isSuperAdmin={user.roles.includes("super_admin")}
          locale={locale}
          dict={dict}
        />
      </div>
    </AppShell>
  );
}

export default async function AdminUsersPage({ params, searchParams }: PageProps<"/[locale]/admin/users">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="bg-surface min-h-screen p-8 text-center" />}>
      <AdminUsersContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
