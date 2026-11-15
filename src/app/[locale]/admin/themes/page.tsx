import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadThemeStudio } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { ThemeStudio } from "@/components/admin-reports/ThemeStudio";
import { Forbidden, isForbidden, PageTitle } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function ThemesPage({ params }: Props) {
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
  const path = `/${locale}/admin/themes`;
  const user = await requireUser(locale, path);
  let studio;
  try {
    studio = await loadThemeStudio(user);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "الثيمات" : "Theme Studio"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      <ThemeStudio
        locale={locale}
        themes={studio.themes.map((t) => ({
          id: t.id,
          active: t.active,
          manifest: t.manifest,
          options: t.options,
          overrides: t.overrides,
        }))}
      />
    </TeachShell>
  );
}
