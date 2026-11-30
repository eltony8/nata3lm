import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { canEnterAdmin } from "@/server/common/permissions";
import { loadAdminOverview, loadPlatformCharts } from "@/server/modules/reports/controller/admin.queries";
import { DashboardCharts } from "@/components/admin-reports/DashboardCharts";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Forbidden, num, PageTitle, sar, Stat, StatGrid } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function AdminHome({ params }: Props) {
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
  const path = `/${locale}/admin`;
  const user = await requireUser(locale, path);
  if (!canEnterAdmin(user))
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  const [o, charts] = await Promise.all([loadAdminOverview(user), loadPlatformCharts(user)]);
  const a = (p: string) => `/${locale}/admin${p}`;

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle title={ar ? "لوحة التحكم" : "Admin dashboard"} />
      <StatGrid>
        <Stat label={ar ? "الطلاب" : "Students"} value={num(o.students, locale)} href={a("/reports/students")} />
        <Stat
          label={ar ? "حسابات جديدة (24 ساعة)" : "New accounts (24 h)"}
          value={num(o.newUsers24h, locale)}
          href={a("/users")}
        />
        <Stat
          label={ar ? "مدفوعات مستنية مراجعة" : "Payments to review"}
          value={num(o.pendingPayments, locale)}
          href={a("/payments")}
          tone={o.pendingPayments ? "alert" : "default"}
        />
        <Stat
          label={ar ? "أقساط متأخرة" : "Overdue installments"}
          value={num(o.overdueInstallments, locale)}
          tone={o.overdueInstallments ? "alert" : "default"}
        />
        <Stat
          label={ar ? "كورسات مستنية مراجعة" : "Courses in review"}
          value={num(o.coursesInReview, locale)}
          href={a("/reviews")}
        />
        <Stat label={ar ? "أسئلة من غير رد" : "Unanswered questions"} value={num(o.unansweredQuestions, locale)} />
        <Stat
          label={ar ? "واجبات مستنية تصحيح" : "Submissions to grade"}
          value={num(o.ungradedSubmissions, locale)}
          href={`/${locale}/teach/grading`}
        />
        {o.revenueLast30Days !== null && (
          <Stat
            label={ar ? "الإيرادات (30 يوم)" : "Revenue (30 days)"}
            value={sar(o.revenueLast30Days, locale)}
            href={a("/reports/revenue")}
          />
        )}
      </StatGrid>
      <DashboardCharts locale={locale} charts={charts} scope="platform" />
    </TeachShell>
  );
}
