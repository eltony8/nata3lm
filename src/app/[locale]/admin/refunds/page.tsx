import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Card, Forbidden, isForbidden, PageTitle, sar } from "@/components/admin-reports/ui";
import Link from "next/link";
import { loadRefunds } from "@/server/modules/commerce/controller/admin-commerce.queries";
import { RefundDecision } from "@/components/admin-commerce/forms";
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
  const path = `/${locale}/admin/refunds`;
  const user = await requireUser(locale, path);
  const sp = await searchParams;
  let data;
  try {
    data = await loadRefunds(
      user,
      (["pending", "approved", "rejected"] as const).find((s) => s === sp.status) ?? "pending",
    );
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
      <PageTitle title={ar ? "طلبات الاسترداد" : "Refund requests"} back={back} />
      <nav className="flex gap-2 text-sm font-bold">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <Link
            key={s}
            href={`${path}?status=${s}`}
            className={`rounded-full px-4 py-2 no-underline ${(sp.status ?? "pending") === s ? "bg-primary text-primary-ink" : "bg-surface-2 text-ink"}`}
          >
            {
              {
                pending: ar ? "مستنية" : "Pending",
                approved: ar ? "اتقبلت" : "Approved",
                rejected: ar ? "اترفضت" : "Rejected",
              }[s]
            }
          </Link>
        ))}
      </nav>
      {data.length === 0 ? (
        <Card>
          <p className="text-muted text-sm">{ar ? "مفيش طلبات." : "No requests."}</p>
        </Card>
      ) : (
        data.map((r) => (
          <Card key={r.request.id} title={`${r.name} · ${ar ? r.productAr : r.productEn}`}>
            <dl className="text-muted grid gap-1 text-sm sm:grid-cols-4">
              <div>
                {ar ? "دفع" : "Paid"}: <b className="text-ink">{sar(r.paid, locale)}</b>
              </div>
              <div>
                {ar ? "استهلك" : "Consumed"}: <b className="text-ink">{Math.round(r.consumptionBps / 100)}%</b>
              </div>
              <div>
                {ar ? "طلب في" : "Requested"}: {formatDateTime(r.request.createdAt, locale)}
              </div>
              <div dir="ltr">{r.email}</div>
            </dl>
            <p className="bg-surface-2 text-ink mt-3 rounded-[var(--radius-control)] p-3 text-sm">{r.request.reason}</p>
            {r.request.status === "pending" ? (
              <div className="mt-3">
                <RefundDecision locale={locale} refundId={r.request.id} />
              </div>
            ) : (
              <p className="text-muted mt-3 text-sm">{r.request.note}</p>
            )}
          </Card>
        ))
      )}
    </TeachShell>
  );
}
