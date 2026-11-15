import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";
import { loadManagedCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { BroadcastForm } from "@/components/engagement/BroadcastForm";
import { Forbidden, PageTitle } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function BroadcastPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const path = `/${locale}/admin/broadcast`;
  const user = await requireUser(locale, path);
  if (!can(user, "notifications.broadcast"))
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  const [{ reference }, courses] = await Promise.all([loadOnboarding(user), loadManagedCourses(user, "published")]);
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "إعلان للطلاب" : "Send an announcement"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      <BroadcastForm
        locale={locale}
        courses={courses.map((c) => ({ id: c.id, name: ar ? c.titleAr : c.titleEn }))}
        universities={reference.universities.map((u) => ({ id: u.id, name: ar ? u.nameAr : u.nameEn }))}
      />
    </TeachShell>
  );
}
