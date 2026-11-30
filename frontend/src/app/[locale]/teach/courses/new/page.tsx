import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../../nav-helper";
import { CourseForm } from "../course-form";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.teach.newCourse} - ${dict.brand}` };
}

async function NewCourseContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/teach/courses/new`);
  if (!can(user, "courses.create")) {
    notFound();
  }

  const [dict, theme, { reference }] = await Promise.all([
    getDictionary(locale),
    getActiveTheme(),
    loadOnboarding(user),
  ]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/teach`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex items-center gap-2 text-sm">
          <Link href={`/${locale}/teach`} className="text-muted hover:text-ink no-underline">
            {dict.teach.myCourses}
          </Link>
          <span className="text-muted">/</span>
          <span className="text-ink font-semibold">{dict.teach.newCourse}</span>
        </div>

        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.teach.newCourse}</h1>
        </div>

        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6 sm:p-8">
          <CourseForm locale={locale} dict={dict} reference={reference} />
        </div>
      </div>
    </AppShell>
  );
}

export default async function NewCoursePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <NewCourseContent locale={locale} />
    </Suspense>
  );
}
