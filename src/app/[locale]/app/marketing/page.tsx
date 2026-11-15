import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadMarketerDashboard } from "@/server/modules/reports/controller/admin.queries";
import { Card, Forbidden, num, pct, PageTitle, sar, Stat, StatGrid, Table } from "@/components/admin-reports/ui";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function MarketingPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/marketing`);
  if (!user.roles.includes("marketer")) return <Forbidden locale={locale} />;
  const d = await loadMarketerDashboard(user);
  const h = await headers();
  const origin = process.env.BETTER_AUTH_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <PageTitle title={ar ? "التسويق" : "Marketing"} />
      <StatGrid>
        <Stat
          label={ar ? "طلبات بكودك" : "Orders with your code"}
          value={num(
            d.codes.reduce((s, c) => s + c.orders, 0),
            locale,
          )}
        />
        <Stat
          label={ar ? "المبيعات" : "Sales"}
          value={sar(
            d.codes.reduce((s, c) => s + c.sales, 0),
            locale,
          )}
        />
        <Stat label={ar ? "عمولتك (كلها)" : "Commission earned"} value={sar(d.commissionEarned, locale)} />
        <Stat label={ar ? "مستحق ليك دلوقتي" : "Owed to you now"} value={sar(d.owed, locale)} />
      </StatGrid>
      <Card title={ar ? "أكوادك" : "Your codes"}>
        <Table
          empty={ar ? "مفيش أكواد لسه. الأدمن بيعملهالك." : "No codes yet. An admin creates them for you."}
          head={[
            ar ? "الكود واللينك" : "Code and link",
            ar ? "عمولتك" : "Commission",
            ar ? "خصم الطالب" : "Student discount",
            ar ? "طلبات" : "Orders",
            ar ? "مبيعات" : "Sales",
          ]}
          rows={d.codes.map((c) => [
            <span key="c" className="flex flex-col gap-1" dir="ltr">
              <b>{c.code}</b>
              <code className="text-muted text-xs break-all select-all">{`${origin}/${locale}/r/${c.code}`}</code>
              {!c.active && (
                <span className="text-xs text-rose-700 dark:text-rose-300">{ar ? "متوقف" : "inactive"}</span>
              )}
            </span>,
            pct(c.commissionBps),
            pct(c.studentDiscountBps),
            num(c.orders, locale),
            sar(c.sales, locale),
          ])}
        />
      </Card>
    </div>
  );
}
