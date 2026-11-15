import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadEarningsReport } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { CsvButton } from "@/components/admin-reports/CsvButton";
import { PayoutForm } from "@/components/admin-reports/PayoutForm";
import { Card, Forbidden, isForbidden, PageTitle, sar, Stat, StatGrid, Table } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function EarningsPage({ params }: Props) {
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
  const path = `/${locale}/admin/reports/earnings`;
  const user = await requireUser(locale, path);
  let rows;
  try {
    rows = await loadEarningsReport(user);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  const roleName = (r: string) => ({ teacher: ar ? "مدرس" : "Teacher", marketer: ar ? "مسوّق" : "Marketer" })[r] ?? r;
  const total = (k: "earned" | "paidOut" | "owed") => rows.reduce((s, r) => s + r[k], 0);

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "أرباح المدرسين والمسوّقين" : "Teacher and marketer earnings"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      <StatGrid>
        <Stat label={ar ? "إجمالي المستحق" : "Total earned"} value={sar(total("earned"), locale)} />
        <Stat label={ar ? "اتدفع" : "Paid out"} value={sar(total("paidOut"), locale)} />
        <Stat
          label={ar ? "باقي ليهم" : "Owed now"}
          value={sar(total("owed"), locale)}
          tone={total("owed") > 0 ? "alert" : "default"}
        />
      </StatGrid>
      <Card
        title={ar ? "لكل شخص" : "Per person"}
        actions={
          <CsvButton
            label="CSV"
            filename="earnings.csv"
            head={["name", "email", "roles", "earned_sar", "paid_out_sar", "owed_sar"]}
            rows={rows.map((r) => [r.name, r.email, r.roles.join(" "), r.earned / 100, r.paidOut / 100, r.owed / 100])}
          />
        }
      >
        <Table
          empty={ar ? "مفيش أرباح لسه." : "No earnings yet."}
          head={[
            ar ? "الاسم" : "Name",
            ar ? "الدور" : "Role",
            ar ? "المستحق" : "Earned",
            ar ? "اتدفع" : "Paid",
            ar ? "الباقي" : "Owed",
            "",
          ]}
          rows={rows.map((r) => [
            <span key="n" className="flex flex-col">
              <span className="font-bold">{r.name}</span>
              <bdi className="text-muted text-xs" dir="ltr">
                {r.email}
              </bdi>
            </span>,
            r.roles
              .filter((x) => x === "teacher" || x === "marketer")
              .map(roleName)
              .join("، "),
            sar(r.earned, locale),
            sar(r.paidOut, locale),
            <b key="o">{sar(r.owed, locale)}</b>,
            <PayoutForm key="p" locale={locale} userId={r.userId} owed={r.owed} />,
          ])}
        />
      </Card>
    </TeachShell>
  );
}
