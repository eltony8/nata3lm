import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, isForbidden, PageTitle, Table, sar } from "@/components/admin-reports/ui";
import { loadMarketerCodes } from "@/server/modules/commerce/controller/admin-commerce.queries";
import { MarketerForm } from "@/components/admin-commerce/forms";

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
  const path = `/${locale}/admin/marketers`;
  const user = await requireUser(locale, path);
  void searchParams;
  let data;
  try {
    data = await loadMarketerCodes(user);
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
      <PageTitle title={ar ? "المسوّقين وأكوادهم" : "Marketers and codes"} back={back} />
      <Card title={ar ? "كود مسوّق جديد" : "New marketer code"}>
        <MarketerForm locale={locale} />
      </Card>
      <Card title={ar ? "الأكواد" : "Codes"}>
        <Table
          empty={ar ? "مفيش أكواد." : "No codes."}
          head={[
            ar ? "المسوّق" : "Marketer",
            ar ? "الكود" : "Code",
            ar ? "عمولة" : "Commission",
            ar ? "خصم الطالب" : "Discount",
            ar ? "طلبات" : "Orders",
            ar ? "مبيعات" : "Sales",
          ]}
          rows={data.map((m) => [
            <span key="n" className="flex flex-col">
              <b>{m.name}</b>
              <bdi dir="ltr" className="text-muted text-xs">
                {m.email}
              </bdi>
            </span>,
            <bdi key="c" dir="ltr" className="font-bold">
              {m.code.code}
            </bdi>,
            `${m.code.commissionBps / 100}%`,
            `${m.code.studentDiscountBps / 100}%`,
            m.orders,
            sar(m.sales, locale),
          ])}
        />
      </Card>
    </TeachShell>
  );
}
