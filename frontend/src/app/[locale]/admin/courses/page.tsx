import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadManagedCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { AdminCoursesTable } from "./courses-table";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.admin.courses.title} - ${dict.brand}` };
}

async function AdminCoursesContent({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await requireUser(locale, `/${locale}/admin/courses`);
  if (!can(user, "courses.manage_any")) {
    notFound();
  }

  const { status } = await searchParams;
  const [dict, theme, courses] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadManagedCourses(user, status),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/courses`);
  const base = { locale, dict, options: theme.options, capabilities };

  const canSetRevenueShare = can(user, "courses.set_revenue_share");

  const statusChips = [
    { label: dict.admin.courses.filterAll, href: `/${locale}/admin/courses`, active: !status },
    {
      label: dict.admin.courses.filterDraft,
      href: `/${locale}/admin/courses?status=draft`,
      active: status === "draft",
    },
    {
      label: dict.admin.courses.filterInReview,
      href: `/${locale}/admin/courses?status=in_review`,
      active: status === "in_review",
    },
    {
      label: dict.admin.courses.filterPublished,
      href: `/${locale}/admin/courses?status=published`,
      active: status === "published",
    },
    {
      label: dict.admin.courses.filterArchived,
      href: `/${locale}/admin/courses?status=archived`,
      active: status === "archived",
    },
  ];

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.admin.courses.title}</h1>
          <p className="text-muted mt-1 text-sm">{dict.admin.courses.allCourses}</p>
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {statusChips.map((chip) => (
            <Link
              key={chip.href}
              href={chip.href}
              className={`inline-flex min-h-[38px] items-center rounded-full px-4 text-xs font-semibold no-underline transition-colors ${
                chip.active
                  ? "bg-primary text-primary-ink"
                  : "bg-surface-2 text-muted hover:text-ink hover:bg-surface border border-[var(--color-line)]"
              }`}
            >
              {chip.label}
            </Link>
          ))}
        </div>

        <AdminCoursesTable courses={courses} canSetRevenueShare={canSetRevenueShare} locale={locale} dict={dict} />
      </div>
    </AppShell>
  );
}

export default async function AdminCoursesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <AdminCoursesContent locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}
