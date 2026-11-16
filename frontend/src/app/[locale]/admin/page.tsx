import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { can, canEnterAdmin } from "@/server/common/permissions";
import { loadAdminOverview, loadPlatformCharts } from "@/server/modules/reports/controller/admin.queries";
import { DashboardCharts } from "@/components/admin-reports/DashboardCharts";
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
  const [o, charts] = await Promise.all([loadAdminOverview(user), loadPlatformCharts(user)]);
  const a = (p: string) => `/${locale}/admin${p}`;

  // Every admin area, grouped (owner: full control of the platform from one place).
  type L = { href: string; ar: string; en: string; show: boolean };
  const groups: { ar: string; en: string; icon: string; links: L[] }[] = [
    {
      ar: "الفلوس والمبيعات",
      en: "Money and sales",
      icon: "💰",
      links: [
        { href: a("/payments"), ar: "مراجعة المدفوعات", en: "Payments to review", show: can(user, "commerce.manage") },
        { href: a("/topups"), ar: "شحن المحافظ", en: "Wallet top-ups", show: can(user, "commerce.manage") },
        {
          href: a("/products"),
          ar: "المنتجات والأسعار",
          en: "Products and prices",
          show: can(user, "commerce.manage"),
        },
        { href: a("/coupons"), ar: "الكوبونات", en: "Coupons", show: can(user, "commerce.manage") },
        { href: a("/codes"), ar: "أكواد التفعيل", en: "Activation codes", show: can(user, "commerce.manage") },
        { href: a("/activate"), ar: "تفعيل يدوي", en: "Manual activation", show: can(user, "commerce.manage") },
        { href: a("/installments"), ar: "الأقساط والمتأخرات", en: "Installments", show: can(user, "commerce.manage") },
        { href: a("/refunds"), ar: "طلبات الاسترداد", en: "Refunds", show: can(user, "money.manage") },
        { href: a("/marketers"), ar: "المسوّقين", en: "Marketers", show: can(user, "money.manage") },
        { href: a("/reports/revenue"), ar: "تقرير الإيرادات", en: "Revenue report", show: can(user, "money.manage") },
        {
          href: a("/reports/earnings"),
          ar: "أرباح المدرسين والمسوّقين",
          en: "Earnings and payouts",
          show: can(user, "money.manage"),
        },
      ],
    },
    {
      ar: "الطلاب والتفاعل",
      en: "Students and engagement",
      icon: "🎓",
      links: [
        { href: a("/users"), ar: "المستخدمين والصلاحيات", en: "Users and roles", show: true },
        { href: a("/loyalty"), ar: "نقاط الولاء", en: "Loyalty points", show: can(user, "commerce.manage") },
        {
          href: a("/broadcast"),
          ar: "إعلان وإشعارات للطلاب",
          en: "Announcements",
          show: can(user, "notifications.broadcast"),
        },
        { href: a("/reports/students"), ar: "الطلاب حسب الجامعة والفرع", en: "Students by university", show: true },
        { href: a("/reports/video"), ar: "مشاهدات الفيديو", en: "Video views", show: true },
      ],
    },
    {
      ar: "المحتوى",
      en: "Content",
      icon: "📚",
      links: [
        { href: a("/courses"), ar: "الكورسات", en: "Courses", show: true },
        { href: a("/reviews"), ar: "مراجعة الكورسات", en: "Course reviews", show: true },
        { href: a("/revisions"), ar: "تعديلات الدروس", en: "Lesson revisions", show: true },
        {
          href: a("/catalog"),
          ar: "الجامعات والفروع والمسارات",
          en: "Universities and tracks",
          show: can(user, "catalog.manage"),
        },
      ],
    },
    {
      ar: "الموقع والإعدادات",
      en: "Site and settings",
      icon: "⚙️",
      links: [
        {
          href: a("/home"),
          ar: "الصفحة الرئيسية: المواد وترتيبها والإحصائيات",
          en: "Home page: subjects, order, stats",
          show: can(user, "settings.manage"),
        },
        {
          href: a("/site"),
          ar: "التواصل والسوشيال وشريط الإعلان",
          en: "Contact, social, announcement",
          show: can(user, "settings.manage"),
        },
        {
          href: a("/settings"),
          ar: "إعدادات الدفع والسياسات",
          en: "Payment and policy settings",
          show: can(user, "settings.manage"),
        },
        { href: a("/themes"), ar: "الثيمات (Theme Studio)", en: "Theme Studio", show: can(user, "theme.manage") },
        { href: a("/audit"), ar: "سجل التعديلات", en: "Audit log", show: can(user, "audit.view") },
      ],
    },
  ]
    .map((g) => ({ ...g, links: g.links.filter((l) => l.show) }))
    .filter((g) => g.links.length);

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
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <Card key={g.en} title={`${g.icon} ${ar ? g.ar : g.en}`}>
            <ul className="grid gap-2 sm:grid-cols-2">
              {g.links.map((l) => (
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
        ))}
      </div>
    </TeachShell>
  );
}
