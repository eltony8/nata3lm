import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadManagedCourses } from "@/server/modules/catalog/controller/catalog.queries";
import { loadMyPackages } from "@/server/modules/commerce/controller/wallet.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { TeacherPackagesClient } from "@/components/commerce/TeacherPackagesClient";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function TeacherPackagesPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const path = `/${locale}/teach/packages`;
  const user = await requireUser(locale, path);
  if (!can(user, "courses.create")) notFound();
  const [courses, packages] = await Promise.all([loadManagedCourses(user), loadMyPackages(user)]);
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <TeacherPackagesClient
        locale={locale}
        courses={courses.map((c) => ({ id: c.id, titleAr: c.titleAr, titleEn: c.titleEn }))}
        packages={packages}
      />
    </TeachShell>
  );
}
