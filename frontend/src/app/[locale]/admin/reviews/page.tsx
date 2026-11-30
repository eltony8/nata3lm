import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { loadReviewQueue } from "@/server/modules/catalog/controller/catalog.queries";
import { can } from "@/server/common/permissions";
import { loadSlots } from "@/themes/registry";
import { getActiveTheme } from "@/themes/resolve";
import { getAppNav } from "../../nav-helper";
import { ReviewQueue } from "./review-queue";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.admin.reviews.title} - ${dict.brand}` };
}

async function AdminReviewsContent({ locale }: { locale: Locale }) {
  const user = await requireUser(locale, `/${locale}/admin/reviews`);
  if (!can(user, "courses.manage_any")) {
    notFound();
  }

  const [dict, theme, items] = await Promise.all([getDictionary(locale), getActiveTheme(), loadReviewQueue(user)]);

  const { AppShell } = await loadSlots(theme.id);
  const { nav, isAdmin, capabilities } = getAppNav(user, locale, dict, `/${locale}/admin/reviews`);
  const base = { locale, dict, options: theme.options, capabilities };

  return (
    <AppShell {...base} user={{ name: user.name, email: user.email }} nav={nav} isAdmin={isAdmin}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-ink text-2xl font-bold sm:text-3xl">{dict.admin.reviews.title}</h1>
          <p className="text-muted mt-1 text-sm">{dict.admin.reviews.queueTitle}</p>
        </div>

        <ReviewQueue items={items} locale={locale} dict={dict} />
      </div>
    </AppShell>
  );
}

export default async function AdminReviewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <Suspense fallback={<div className="min-h-screen p-8 text-center">Loading...</div>}>
      <AdminReviewsContent locale={locale} />
    </Suspense>
  );
}
