import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadRevenueReport } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { CsvButton } from "@/components/admin-reports/CsvButton";
import {
  Bars,
  Card,
  Forbidden,
  isForbidden,
  num,
  PageTitle,
  sar,
  Stat,
  StatGrid,
  Table,
} from "@/components/admin-reports/ui";

export const instant = false;

type SP = { from?: string; to?: string; group?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };

export default async function RevenuePage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

const day = (d: Date) => d.toISOString().slice(0, 10);

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<SP> }) {
  const ar = locale === "ar";
  const path = `/${locale}/admin/reports/revenue`;
  const user = await requireUser(locale, path);
  const sp = await searchParams;
  const valid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
  const groupBy = sp.group === "month" ? "month" : "day";
  // `to` is inclusive in the form: the report's end is the next midnight.
  const toParam = valid(sp.to);
  const to = toParam ? day(new Date(new Date(toParam).getTime() + 86_400_000)) : undefined;
  let r;
  try {
    r = await loadRevenueReport(user, { from: valid(sp.from), to, groupBy });
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  const shownTo = day(new Date(r.to.getTime() - 1));
  const methods: Record<string, string> = ar
    ? { bank_transfer: "تحويل بنكي", activation_code: "كود تفعيل", manual: "تفعيل يدوي", moyasar: "بطاقة (Moyasar)" }
    : {
        bank_transfer: "Bank transfer",
        activation_code: "Activation code",
        manual: "Manual",
        moyasar: "Card (Moyasar)",
      };
  const csv = ar ? "CSV" : "CSV";
  const input = "border-line bg-surface text-ink min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm";

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "الإيرادات والمبيعات" : "Revenue and sales"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />

      <form
        method="get"
        className="border-line bg-surface flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border p-4"
      >
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "من" : "From"}
          <input type="date" name="from" defaultValue={day(r.from)} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "لحد" : "To"}
          <input type="date" name="to" defaultValue={shownTo} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "التجميع" : "Group by"}
          <select name="group" defaultValue={groupBy} className={input}>
            <option value="day">{ar ? "يومي" : "Day"}</option>
            <option value="month">{ar ? "شهري" : "Month"}</option>
          </select>
        </label>
        <button
          type="submit"
          className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold"
        >
          {ar ? "اعرض" : "Show"}
        </button>
      </form>

      <StatGrid>
        <Stat label={ar ? "إجمالي المدفوع" : "Gross"} value={sar(r.totals.gross, locale)} />
        <Stat label={ar ? "رسوم الدفع" : "Fees"} value={sar(r.totals.fees, locale)} />
        <Stat label={ar ? "مسترد" : "Refunded"} value={sar(r.totals.refunded, locale)} />
        <Stat label={ar ? "الصافي" : "Net"} value={sar(r.totals.net, locale)} />
        <Stat label={ar ? "عدد المدفوعات" : "Payments"} value={num(r.totals.payments, locale)} />
      </StatGrid>

      <Card
        title={ar ? "الإيرادات على الوقت" : "Revenue over time"}
        actions={
          <CsvButton
            label={csv}
            filename={`revenue-${day(r.from)}-${shownTo}.csv`}
            head={["period", "amount_sar", "payments"]}
            rows={r.series.map((s) => [s.period, s.amount / 100, s.payments])}
          />
        }
      >
        <Bars
          caption={ar ? "الإيرادات لكل فترة" : "Revenue per period"}
          rows={r.series.map((s) => ({ label: s.period, value: s.amount }))}
          format={(v) => sar(v, locale)}
        />
      </Card>

      <Card
        title={ar ? "حسب المنتج" : "By product"}
        actions={
          <CsvButton
            label={csv}
            filename="revenue-by-product.csv"
            head={["product", "amount_sar", "payments"]}
            rows={r.byProduct.map((p) => [ar ? p.titleAr : p.titleEn, p.amount / 100, p.payments])}
          />
        }
      >
        <Table
          head={[ar ? "المنتج" : "Product", ar ? "المبلغ" : "Amount", ar ? "مدفوعات" : "Payments"]}
          rows={r.byProduct.map((p) => [ar ? p.titleAr : p.titleEn, sar(p.amount, locale), num(p.payments, locale)])}
        />
      </Card>

      <Card title={ar ? "حسب طريقة الدفع" : "By payment method"}>
        <Table
          head={[ar ? "الطريقة" : "Method", ar ? "المبلغ" : "Amount", ar ? "مدفوعات" : "Payments"]}
          rows={r.byMethod.map((m) => [
            methods[m.provider] ?? m.provider,
            sar(m.amount, locale),
            num(m.payments, locale),
          ])}
        />
      </Card>

      <Card title={ar ? "الكوبونات" : "Coupons"}>
        <Table
          head={[ar ? "الكود" : "Code", ar ? "طلبات" : "Orders", ar ? "الخصم" : "Discount", ar ? "بعد الخصم" : "Total"]}
          rows={r.byCoupon.map((c) => [
            <bdi key="c" dir="ltr">
              {c.code}
            </bdi>,
            num(c.orders, locale),
            sar(c.discount, locale),
            sar(c.total, locale),
          ])}
        />
      </Card>

      <Card title={ar ? "المسوّقين" : "Marketers"}>
        <Table
          head={[
            ar ? "المسوّق" : "Marketer",
            ar ? "الكود" : "Code",
            ar ? "طلبات" : "Orders",
            ar ? "المبيعات" : "Sales",
          ]}
          rows={r.byMarketer.map((m) => [
            m.name,
            <bdi key="c" dir="ltr">
              {m.code}
            </bdi>,
            num(m.orders, locale),
            sar(m.total, locale),
          ])}
        />
      </Card>
    </TeachShell>
  );
}
