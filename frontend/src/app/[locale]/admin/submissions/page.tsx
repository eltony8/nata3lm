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
import { SubmissionsGrading } from "./submissions-grading";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  const title =
    (dict.admin as { submissions?: { title?: string } })?.submissions?.title ??
    (locale === "ar" ? "رصد التكليفات والواجبات" : "Grading & Submissions");
  return { title: `${title} - ${dict.brand}` };
}

async function AdminSubmissionsContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/submissions`);
  if (!can(user, "courses.manage_any")) {
    notFound();
  }

  const [dict, theme] = await Promise.all([getDictionary(locale), getActiveTheme()]);
  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/submissions`);
  const base = { locale, dict, options: theme.options, capabilities };
  const isAr = locale === "ar";

  const t = (dict.admin as { submissions?: Record<string, string> })?.submissions ?? {};

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">
            {t.title || (isAr ? "رصد التكليفات والواجبات" : "Grading & Submissions")}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {t.subtitle ||
              (isAr
                ? "تصحيح واجبات ومشاريع الطلاب ورصد الدرجات والملاحظات"
                : "Grade student assignments, verify projects, and enter scores and feedback")}
          </p>
        </div>

        <SubmissionsGrading dict={dict as Record<string, unknown>} locale={locale} />
      </div>
    </AppShell>
  );
}

export default async function AdminSubmissionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="text-muted min-h-screen p-8 text-center">Loading...</div>}>
      <AdminSubmissionsContent locale={locale} />
    </Suspense>
  );
}
