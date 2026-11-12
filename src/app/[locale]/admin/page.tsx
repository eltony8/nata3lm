import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { can, canEnterAdmin } from "@/server/permissions";
import { loadAdminOverview } from "@/server/loaders/admin";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, num, PageTitle, sar, Stat, StatGrid } from "@/components/admin-reports/ui";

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
  const o = await loadAdminOverview(user);
  const a = (p: string) => `/${locale}/admin${p}`;

  const links = [
    { href: a("/reports/students"), ar: "الطلاب حسب الجامعة والفرع", en: "Students by university", show: true },
    { href: a("/reports/video"), ar: "مشاهدات الفيديو", en: "Video views", show: true },
    {
      href: a("/reports/revenue"),
      ar: "الإيرادات والمبيعات",
      en: "Revenue and sales",
      show: can(user, "money.manage"),
    },
    {
      href: a("/reports/earnings"),
      ar: "أرباح المدرسين والمسوّقين",
      en: "Teacher and marketer earnings",
      show: can(user, "money.manage"),
    },
    { href: a("/audit"), ar: "سجل التعديلات", en: "Audit log", show: can(user, "audit.view") },
    { href: a("/themes"), ar: "الثيمات (Theme Studio)", en: "Theme Studio", show: can(user, "theme.manage") },
    {
      href: a("/broadcast"),
      ar: "إعلان للطلاب",
      en: "Send an announcement",
      show: can(user, "notifications.broadcast"),
    },
    { href: a("/users"), ar: "المستخدمين", en: "Users", show: true },
    { href: a("/courses"), ar: "الكورسات", en: "Courses", show: true },
  ].filter((l) => l.show);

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
      <Card title={ar ? "التقارير والإدارة" : "Reports and management"}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="border-line hover:border-primary text-ink flex min-h-[48px] items-center rounded-[var(--radius-control)] border px-4 text-sm font-bold no-underline"
              >
                {ar ? l.ar : l.en}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </TeachShell>
  );
}
