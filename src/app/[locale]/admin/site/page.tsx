import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, isForbidden, PageTitle } from "@/components/admin-reports/ui";
import { can } from "@/server/common/permissions";
import {
  loadSiteSettingsForAdmin,
  loadVideoSecurity,
} from "@/server/modules/commerce/controller/admin-commerce.queries";
import { SiteSettingsForm, VideoSecurityForm } from "@/components/admin-commerce/forms";

export const instant = false;

type SP = Record<string, string | undefined>;
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };

export default async function Page({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<SP> }) {
  const ar = locale === "ar";
  const path = `/${locale}/admin/site`;
  const user = await requireUser(locale, path);
  void searchParams;
  let data;
  try {
    data = await (can(user, "settings.manage")
      ? loadSiteSettingsForAdmin()
      : Promise.reject(Object.assign(new Error("forbidden"), { name: "ForbiddenError" })));
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  const back = { href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" };
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle title={ar ? "إعدادات الموقع والتواصل" : "Site and contact settings"} back={back} />
      <Card>
        <SiteSettingsForm locale={locale} initial={data} />
      </Card>
      <Card title={ar ? "🔒 حماية الفيديوهات من السرقة" : "🔒 Video protection"}>
        <VideoSecurityForm locale={locale} initial={await loadVideoSecurity()} />
      </Card>
    </TeachShell>
  );
}
