import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, isForbidden, PageTitle, Table, sar } from "@/components/admin-reports/ui";
import { loadCoupons } from "@/server/modules/commerce/controller/admin-commerce.queries";
import { CouponForm, CouponToggle } from "@/components/admin-commerce/forms";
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
  const path = `/${locale}/admin/coupons`;
  const user = await requireUser(locale, path);
  void searchParams;
  let data;
  try {
    data = await loadCoupons(user);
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
      <PageTitle title={ar ? "الكوبونات" : "Coupons"} back={back} />
      <Card title={ar ? "كوبون جديد" : "New coupon"}>
        <CouponForm locale={locale} />
      </Card>
      <Card title={ar ? "كل الكوبونات" : "All coupons"}>
        <Table
          empty={ar ? "مفيش كوبونات." : "No coupons."}
          head={[
            ar ? "الكود" : "Code",
            ar ? "الخصم" : "Discount",
            ar ? "اتستخدم" : "Used",
            ar ? "الفترة" : "Window",
            ar ? "الحالة" : "Status",
            "",
          ]}
          rows={data.map(({ coupon: c, orders }) => [
            <bdi key="c" dir="ltr" className="font-bold">
              {c.code}
            </bdi>,
            c.kind === "percent" ? `${c.value / 100}%` : sar(c.value, locale),
            `${orders}${c.maxUses ? ` / ${c.maxUses}` : ""}`,
            <span key="w" className="text-muted text-xs">
              {c.startsAt ? formatDateTime(c.startsAt, locale) : "—"} →{" "}
              {c.endsAt ? formatDateTime(c.endsAt, locale) : "∞"}
            </span>,
            c.active ? (ar ? "شغال" : "Active") : ar ? "متوقف" : "Disabled",
            <CouponToggle key="t" locale={locale} coupon={c} />,
          ])}
        />
      </Card>
    </TeachShell>
  );
}
