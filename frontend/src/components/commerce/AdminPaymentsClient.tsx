"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import { approvePaymentAction, rejectPaymentAction } from "@/server/modules/commerce/controller/commerce.controller";

export type AdminPaymentItem = {
  id: string;
  amount: number;
  provider: string;
  status: "pending_review" | "approved" | "rejected" | "refunded";
  createdAt: Date;
  receiptFileId: string | null;
  rejectReason: string | null;
  orderId: string;
  plan: "full" | "installments";
  dueSeq: number | null;
  userId: string;
  userName: string | null;
  userEmail: string;
  productTitleAr: string;
  productTitleEn: string;
  receiptUrl?: string | null;
};

type AdminPaymentsClientProps = {
  locale: Locale;
  dict: Dictionary;
  payments: AdminPaymentItem[];
  currentStatus: "pending_review" | "approved" | "rejected";
};

export function AdminPaymentsClient({ locale, dict, payments, currentStatus }: AdminPaymentsClientProps) {
  const router = useRouter();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Two-step approve inside the page (the browser's confirm() can be blocked, which silently did nothing). */
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const message = (code?: string) => {
    const key = code?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
    return (code && dict.errors.commerce[key]) || dict.errors.server;
  };

  const t = dict.admin.payments;

  async function handleApprove(id: string) {
    if (confirmingId !== id) {
      setConfirmingId(id);
      return;
    }
    setConfirmingId(null);
    setProcessingId(id);
    setError(null);
    setDone(null);
    try {
      const res = await approvePaymentAction(id);
      if (res.ok) {
        setDone(
          locale === "ar" ? "اتقبل الدفع واتفعّل اشتراك الطالب." : "Payment approved; the student's access is on.",
        );
        router.refresh();
      } else {
        setError(message(res.error));
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReject() {
    if (!rejectingId || rejectReason.trim().length < 3) return;
    setProcessingId(rejectingId);
    setError(null);
    try {
      const res = await rejectPaymentAction(rejectingId, rejectReason.trim());
      if (res.ok) {
        setRejectingId(null);
        setRejectReason("");
        setDone(locale === "ar" ? "اترفض الإيصال ووصل للطالب السبب." : "Receipt rejected; the student got the reason.");
        router.refresh();
      } else {
        setError(message(res.error));
      }
    } catch {
      setError(dict.errors.server);
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{t.title}</h1>
          <p className="text-muted mt-1 text-sm">
            {locale === "ar"
              ? "مراجعة إيصالات التحويل البنكي وتأكيد أو رفض عمليات الدفع"
              : "Review bank transfer receipts and approve or reject payments"}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-line flex gap-2 border-b pb-2">
        <Link
          href={`/${locale}/admin/payments?status=pending_review`}
          className={`flex min-h-[40px] items-center rounded-full px-4 text-xs font-bold no-underline transition-colors ${
            currentStatus === "pending_review"
              ? "bg-amber-500 text-white"
              : "text-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {t.pendingTab}
        </Link>
        <Link
          href={`/${locale}/admin/payments?status=approved`}
          className={`flex min-h-[40px] items-center rounded-full px-4 text-xs font-bold no-underline transition-colors ${
            currentStatus === "approved" ? "bg-emerald-600 text-white" : "text-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {t.approvedTab}
        </Link>
        <Link
          href={`/${locale}/admin/payments?status=rejected`}
          className={`flex min-h-[40px] items-center rounded-full px-4 text-xs font-bold no-underline transition-colors ${
            currentStatus === "rejected" ? "bg-rose-600 text-white" : "text-muted hover:bg-surface-2 hover:text-ink"
          }`}
        >
          {t.rejectedTab}
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-sm font-semibold text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}
      {done && !error && (
        <div
          role="status"
          className="rounded-[var(--radius-control)] bg-emerald-500/10 p-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
        >
          {done}
        </div>
      )}

      {payments.length === 0 ? (
        <div className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-12 text-center">
          {t.empty}
        </div>
      ) : (
        <div className="border-line bg-surface overflow-x-auto rounded-[var(--radius-card)] border shadow-xs">
          <table className="w-full text-start text-xs sm:text-sm">
            <thead className="bg-surface-2 text-muted border-line border-b text-[11px] font-bold uppercase">
              <tr>
                <th className="p-3 text-start">{t.student}</th>
                <th className="p-3 text-start">{t.product}</th>
                <th className="p-3 text-start">{t.plan}</th>
                <th className="p-3 text-start">{t.amount}</th>
                <th className="p-3 text-start">{t.date}</th>
                <th className="p-3 text-center">{t.receipt}</th>
                <th className="p-3 text-end">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {payments.map((p) => {
                const productTitle = locale === "ar" ? p.productTitleAr : p.productTitleEn;
                const isProcessing = processingId === p.id;

                return (
                  <tr key={p.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="p-3">
                      <div className="text-ink font-bold">{p.userName || "—"}</div>
                      <div className="text-muted text-xs">{p.userEmail}</div>
                    </td>
                    <td className="p-3">
                      <div className="text-ink font-medium">{productTitle}</div>
                    </td>
                    <td className="p-3">
                      <span className="border-line bg-surface-2 text-ink rounded border px-2 py-0.5 text-xs font-semibold">
                        {p.plan === "installments"
                          ? locale === "ar"
                            ? `قسط (${p.dueSeq ?? 1})`
                            : `Installment (${p.dueSeq ?? 1})`
                          : dict.checkout.planFull}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="font-display text-ink font-bold">{formatSar(p.amount, locale)}</span>
                    </td>
                    <td className="text-muted p-3 text-xs">
                      {new Date(p.createdAt).toLocaleDateString(
                        locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {p.receiptUrl ? (
                        <a
                          href={p.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-primary/10 hover:bg-primary/20 text-primary inline-flex min-h-[32px] items-center rounded px-3 py-1 text-xs font-bold no-underline transition-colors"
                        >
                          👁️ {locale === "ar" ? "معاينة" : "View"}
                        </a>
                      ) : (
                        <span className="text-muted text-xs">—</span>
                      )}
                    </td>
                    <td className="p-3 text-end">
                      {currentStatus === "pending_review" ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(p.id)}
                            disabled={isProcessing}
                            className="flex min-h-[36px] items-center rounded-[var(--radius-control)] bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {isProcessing
                              ? "..."
                              : confirmingId === p.id
                                ? locale === "ar"
                                  ? "متأكد؟ اضغط للتفعيل"
                                  : "Sure? Click to activate"
                                : t.approve}
                          </button>
                          {confirmingId === p.id && (
                            <button
                              type="button"
                              onClick={() => setConfirmingId(null)}
                              className="text-muted min-h-[36px] px-2 text-xs font-bold"
                            >
                              {locale === "ar" ? "إلغاء" : "Cancel"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(p.id);
                              setRejectReason("");
                            }}
                            disabled={isProcessing}
                            className="flex min-h-[36px] items-center rounded-[var(--radius-control)] bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
                          >
                            {t.reject}
                          </button>
                        </div>
                      ) : (
                        <div className="text-muted text-xs">
                          {p.rejectReason && <span className="font-semibold text-rose-500">{p.rejectReason}</span>}
                          {!p.rejectReason && <span className="font-semibold text-emerald-600">✓</span>}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject Reason Modal Dialog */}
      {rejectingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="border-line bg-surface w-full max-w-md rounded-[var(--radius-card)] border p-6 shadow-2xl">
            <h3 className="font-display text-ink mb-2 text-lg font-bold">{t.rejectDialogTitle}</h3>
            <label htmlFor="reason" className="text-muted mb-2 block text-xs font-semibold">
              {t.rejectReasonLabel}
            </label>
            <textarea
              id="reason"
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={t.rejectReasonPlaceholder}
              className="border-line bg-surface text-ink placeholder:text-muted/60 block w-full rounded-[var(--radius-control)] border p-3 text-sm transition-colors focus:border-rose-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingId(null)}
                className="border-line bg-surface text-ink hover:bg-surface-2 rounded-[var(--radius-control)] border px-4 py-2 text-xs font-bold"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={rejectReason.trim().length < 3 || processingId === rejectingId}
                className="rounded-[var(--radius-control)] bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {t.confirmReject}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
