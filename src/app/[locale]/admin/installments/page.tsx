import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, isForbidden, PageTitle, Table, sar } from "@/components/admin-reports/ui";
import Link from "next/link";
import { loadInstallments } from "@/server/modules/commerce/controller/admin-commerce.queries";
import { InstallmentActions } from "@/components/admin-commerce/forms";
import { formatDateTime } from "@/components/assessment/format";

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
  const path = `/${locale}/admin/installments`;
  const user = await requireUser(locale, path);
  const sp = await searchParams;
  let data;
  try {
    data = await loadInstallments(user, sp.view === "upcoming" ? ["upcoming"] : ["overdue", "due"]);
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
      <PageTitle title={ar ? "الأقساط" : "Installments"} back={back} />
      <nav className="flex gap-2 text-sm font-bold">
        {[
          ["late", ar ? "متأخرة ومستحقة" : "Overdue and due"],
          ["upcoming", ar ? "الجاية" : "Upcoming"],
        ].map(([v, l]) => (
          <Link
            key={v}
            href={`${path}?view=${v}`}
            className={`rounded-full px-4 py-2 no-underline ${(sp.view === "upcoming") === (v === "upcoming") ? "bg-primary text-primary-ink" : "bg-surface-2 text-ink"}`}
          >
            {l}
          </Link>
        ))}
      </nav>
      <Card>
        <Table
          empty={ar ? "مفيش أقساط هنا." : "Nothing here."}
          head={[
            ar ? "الطالب" : "Student",
            ar ? "المنتج" : "Product",
            "#",
            ar ? "المبلغ" : "Amount",
            ar ? "الميعاد" : "Due",
            ar ? "الحالة" : "Status",
            "",
          ]}
          rows={data.map((d) => [
            <span key="n" className="flex flex-col">
              <b>{d.userName}</b>
              <bdi dir="ltr" className="text-muted text-xs">
                {d.userEmail}
              </bdi>
            </span>,
            ar ? d.productTitleAr : d.productTitleEn,
            d.seq,
            sar(d.amount, locale),
            formatDateTime(d.dueAt, locale),
            <span key="s" className={d.status === "overdue" ? "font-bold text-rose-700 dark:text-rose-300" : ""}>
              {
                {
                  overdue: ar ? "متأخر (مقفول)" : "Overdue (locked)",
                  due: ar ? "مستحق" : "Due",
                  upcoming: ar ? "جاي" : "Upcoming",
                  paid: ar ? "مدفوع" : "Paid",
                  waived: ar ? "معفي" : "Waived",
                }[d.status]
              }
            </span>,
            <InstallmentActions
              key="a"
              locale={locale}
              dueId={d.dueId}
              orderId={d.orderId}
              overdue={d.status === "overdue"}
            />,
          ])}
        />
      </Card>
    </TeachShell>
  );
}
