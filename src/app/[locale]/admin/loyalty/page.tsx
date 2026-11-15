import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadLeaderboard, loadLoyaltySettings } from "@/server/modules/loyalty/controller/loyalty.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { AdjustPointsForm, LoyaltySettingsForm } from "@/components/loyalty/LoyaltyAdmin";
import { Card, Forbidden, PageTitle, Table } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function LoyaltyAdminPage({ params }: Props) {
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
  const path = `/${locale}/admin/loyalty`;
  const user = await requireUser(locale, path);
  if (!can(user, "commerce.manage"))
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  const [cfg, top] = await Promise.all([loadLoyaltySettings(), loadLeaderboard(50)]);
  const n = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "نقاط الولاء" : "Loyalty points"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      {can(user, "settings.manage") && (
        <Card title={ar ? "قواعد البرنامج" : "Program rules"}>
          <LoyaltySettingsForm locale={locale} initial={cfg as Parameters<typeof LoyaltySettingsForm>[0]["initial"]} />
        </Card>
      )}
      <Card title={ar ? "إضافة أو خصم نقاط لطالب" : "Add or remove points"}>
        <AdjustPointsForm locale={locale} />
      </Card>
      <Card title={ar ? "أعلى الطلاب" : "Top students"}>
        <Table
          empty={ar ? "مفيش نقاط لسه." : "No points yet."}
          head={["#", ar ? "الطالب" : "Student", ar ? "الجامعة" : "University", ar ? "النقاط" : "Points"]}
          rows={top.map((s) => [
            s.rank,
            s.firstName,
            (ar ? s.universityAr : s.universityEn) ?? "—",
            n.format(s.points),
          ])}
        />
      </Card>
    </TeachShell>
  );
}
