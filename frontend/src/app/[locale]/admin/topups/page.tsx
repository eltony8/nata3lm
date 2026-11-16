import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@shared/i18n";
import { requireUser } from "@/server/auth/session";
import { can } from "@/server/common/permissions";
import { loadTopupReceiptUrl, loadTopupsForAdmin } from "@/server/modules/commerce/controller/wallet.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { Forbidden } from "@/components/admin-reports/ui";
import { AdminTopupsClient } from "@/components/commerce/AdminTopupsClient";

export const instant = false;

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> };

export default async function AdminTopupsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Props["searchParams"] }) {
  const path = `/${locale}/admin/topups`;
  const user = await requireUser(locale, path);
  if (!can(user, "commerce.manage"))
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  const sp = await searchParams;
  const status = sp.status === "approved" || sp.status === "rejected" ? sp.status : "pending_review";
  const raw = await loadTopupsForAdmin(user, status);
  const topups = await Promise.all(
    raw.map(async (x) => ({
      ...x,
      receiptUrl: x.hasReceipt ? await loadTopupReceiptUrl(user, x.id).catch(() => null) : null,
    })),
  );
  return (
    <TeachShell locale={locale} user={user} path={path}>
      <AdminTopupsClient locale={locale} topups={topups} status={status} canCredit={can(user, "money.manage")} />
    </TeachShell>
  );
}
