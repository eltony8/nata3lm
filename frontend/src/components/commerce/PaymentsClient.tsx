"use client";

import { useState } from "react";
import Link from "next/link";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import { payByBankTransfer, payWithPaymob } from "@/server/modules/commerce/controller/commerce.controller";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";

export type OrderItem = {
  id: string;
  plan: "full" | "installments";
  subtotal: number;
  total: number;
  status: "pending_payment" | "partially_paid" | "paid" | "cancelled" | "refunded";
  createdAt: Date;
  product: {
    id: string;
    titleAr: string;
    titleEn: string;
    type: string;
  };
  dues: Array<{
    id: string;
    seq: number;
    amount: number;
    dueAt: Date;
    status: "upcoming" | "due" | "overdue" | "paid" | "waived";
  }>;
  payments: Array<{
    id: string;
    amount: number;
    status: "pending_review" | "approved" | "rejected" | "refunded";
    provider: string;
    rejectReason: string | null;
    createdAt: Date;
    receiptUrl?: string | null;
  }>;
};

type PaymentsClientProps = {
  locale: Locale;
  dict: Dictionary;
  orders: OrderItem[];
  bankDetails: {
    bankNameAr: string;
    bankNameEn: string;
    accountName: string;
    iban: string;
  };
  /** Paymob is configured: offer card payment for the next installment too. */
  paymobEnabled?: boolean;
};

export function PaymentsClient({ locale, dict, orders, bankDetails, paymobEnabled = false }: PaymentsClientProps) {
  const [cardOrderId, setCardOrderId] = useState<string | null>(null);

  async function payByCard(orderId: string) {
    setCardOrderId(orderId);
    setErrorMessage(null);
    try {
      const res = await payWithPaymob(orderId, locale);
      if (res.ok) {
        window.location.assign(res.data.url);
        return;
      }
      const key = res.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
      setErrorMessage(dict.errors.commerce[key] || dict.errors.server);
    } catch {
      setErrorMessage(dict.errors.server);
    }
    setCardOrderId(null);
  }
  const [activeUploadOrderId, setActiveUploadOrderId] = useState<string | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const bankName = locale === "ar" ? bankDetails.bankNameAr : bankDetails.bankNameEn;

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);

    const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setErrorMessage(dict.errors.upload.type);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(dict.errors.upload.size);
      return;
    }

    setUploadFile(file);
  }

  async function handlePayNext(orderId: string) {
    if (!uploadFile) {
      setErrorMessage(locale === "ar" ? "يرجى اختيار ملف الإيصال أولاً." : "Please select the receipt file first.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Upload receipt
      const upRes = await startUpload({
        purpose: "receipt",
        name: uploadFile.name,
        mime: uploadFile.type,
        size: uploadFile.size,
      });

      if (!upRes.ok || !upRes.data) {
        setErrorMessage(dict.errors.upload.missing);
        setSubmitting(false);
        return;
      }

      const { fileId, uploadUrl } = upRes.data;

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": uploadFile.type },
        body: uploadFile,
      });

      if (!putRes.ok) {
        setErrorMessage(dict.errors.upload.missing);
        setSubmitting(false);
        return;
      }

      await finishUpload(fileId);

      // 2. Submit payment
      const payRes = await payByBankTransfer(orderId, fileId);
      if (!payRes.ok) {
        const errKey = payRes.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[errKey] || dict.errors.server);
        setSubmitting(false);
        return;
      }

      setSuccessMessage(
        locale === "ar"
          ? "تم رفع الإيصال بنجاح وجارٍ مراجعته من الإدارة!"
          : "Receipt submitted successfully and is under review!",
      );
      setActiveUploadOrderId(null);
      setUploadFile(null);
    } catch {
      setErrorMessage(dict.errors.server);
    } finally {
      setSubmitting(false);
    }
  }

  const orderStatusBadge: Record<string, { label: string; className: string }> = {
    pending_payment: { label: dict.payments.statusPending, className: "bg-amber-500/10 text-amber-500" },
    partially_paid: { label: dict.payments.statusPartiallyPaid, className: "bg-blue-500/10 text-blue-500" },
    paid: { label: dict.payments.statusPaid, className: "bg-emerald-500/10 text-emerald-500" },
    cancelled: { label: dict.payments.statusCancelled, className: "bg-rose-500/10 text-rose-500" },
    refunded: { label: dict.payments.statusRefunded, className: "bg-surface-2 text-muted" },
  };

  const dueStatusBadge: Record<string, { label: string; className: string }> = {
    upcoming: { label: dict.payments.dueStatusUpcoming, className: "bg-surface-2 text-muted" },
    due: { label: dict.payments.dueStatusDue, className: "bg-amber-500/15 text-amber-600 font-bold" },
    overdue: { label: dict.payments.dueStatusOverdue, className: "bg-rose-500/15 text-rose-600 font-bold" },
    paid: { label: dict.payments.dueStatusPaid, className: "bg-emerald-500/15 text-emerald-600 font-bold" },
    waived: { label: dict.payments.dueStatusWaived, className: "bg-surface-2 text-muted line-through" },
  };

  if (!orders.length) {
    return (
      <div className="border-line bg-surface mx-auto max-w-lg rounded-[var(--radius-card)] border p-12 text-center shadow-xs">
        <div className="text-muted mx-auto mb-4 text-4xl">💳</div>
        <h2 className="font-display text-ink mb-2 text-xl font-bold">{dict.payments.title}</h2>
        <p className="text-muted mb-6 text-sm">{dict.payments.noOrders}</p>
        <Link
          href={`/${locale}`}
          className="bg-primary text-primary-ink inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-6 py-2.5 text-sm font-bold no-underline transition-colors"
        >
          {locale === "ar" ? "تصفح الدورات" : "Browse Courses"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{dict.payments.title}</h1>
          <p className="text-muted mt-1 text-sm">
            {locale === "ar"
              ? "متابعة طلباتك والأقساط والإيصالات المرفوعة"
              : "Track your orders, dues and uploaded receipts"}
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="bg-signal-soft/30 text-signal-ink rounded-[var(--radius-control)] p-4 text-sm font-semibold">
          ✓ {successMessage}
        </div>
      )}

      <div className="space-y-6">
        {orders.map((order) => {
          const productTitle = locale === "ar" ? order.product.titleAr : order.product.titleEn;
          const statusInfo = orderStatusBadge[order.status] ?? {
            label: order.status,
            className: "bg-surface-2 text-muted",
          };
          const hasPendingReview = order.payments.some((p) => p.status === "pending_review");
          const canPayNext = order.status !== "paid" && order.status !== "cancelled" && !hasPendingReview;

          return (
            <div
              key={order.id}
              className="border-line bg-surface overflow-hidden rounded-[var(--radius-card)] border shadow-xs"
            >
              {/* Order Header */}
              <div className="border-line bg-surface-2/40 flex flex-wrap items-center justify-between gap-4 border-b p-5">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-ink text-lg font-bold">{productTitle}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusInfo.className}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                  <div className="text-muted mt-1 text-xs">
                    {dict.payments.orderNumber}: <span className="font-mono">{order.id.slice(0, 8)}</span> ·{" "}
                    {new Date(order.createdAt).toLocaleDateString(
                      locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                    )}
                  </div>
                </div>

                <div className="text-end">
                  <span className="font-display text-primary text-xl font-black">{formatSar(order.total, locale)}</span>
                  <span className="text-muted block text-xs">
                    {order.plan === "installments" ? dict.checkout.planInstallments : dict.checkout.planFull}
                  </span>
                </div>
              </div>

              {/* Rejected receipts with the admin's reason (FR-074): the student must know what to fix. */}
              {order.payments.some((p) => p.status === "rejected") && (
                <div className="border-line border-b px-5 py-3">
                  {order.payments
                    .filter((p) => p.status === "rejected")
                    .map((p) => (
                      <p
                        key={p.id}
                        role="status"
                        className="rounded-[var(--radius-control)] bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        <b>{locale === "ar" ? "الإيصال اترفض" : "Receipt rejected"}</b>
                        {p.rejectReason ? `: ${p.rejectReason}` : ""}
                      </p>
                    ))}
                </div>
              )}

              {/* Installment Dues Table (if installments) */}
              {order.plan === "installments" && order.dues.length > 0 && (
                <div className="p-5">
                  <h3 className="font-display text-ink mb-3 text-sm font-bold">{dict.payments.duesTitle}</h3>
                  <div className="border-line divide-line divide-y overflow-x-auto rounded-[var(--radius-control)] border text-xs sm:text-sm">
                    {order.dues.map((due) => {
                      const dueStatus = dueStatusBadge[due.status] ?? {
                        label: due.status,
                        className: "bg-surface-2 text-muted",
                      };
                      return (
                        <div key={due.id} className="flex min-w-[320px] items-center justify-between p-3">
                          <div className="flex items-center gap-3">
                            <span className="border-line bg-surface-2 text-ink flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">
                              {due.seq}
                            </span>
                            <span className="text-ink font-semibold">
                              {dict.checkout.seq} {due.seq}
                            </span>
                            <span className="text-muted">
                              {new Date(due.dueAt).toLocaleDateString(
                                locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                              )}
                            </span>
                          </div>

                          <div className="flex items-center gap-4">
                            <span className="font-display text-ink font-bold">{formatSar(due.amount, locale)}</span>
                            <span className={`rounded-full px-2.5 py-0.5 text-xs ${dueStatus.className}`}>
                              {dueStatus.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Payments & Receipts History */}
              {order.payments.length > 0 && (
                <div className="border-line border-t p-5">
                  <h3 className="font-display text-ink mb-3 text-sm font-bold">
                    {locale === "ar" ? "سجل الدفعات والإيصالات" : "Payments History"}
                  </h3>
                  <div className="space-y-3">
                    {order.payments.map((p) => (
                      <div
                        key={p.id}
                        className="bg-surface-2/50 rounded-[var(--radius-control)] p-3 text-xs sm:text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-ink font-bold">{formatSar(p.amount, locale)}</span>
                            <span className="text-muted text-xs">
                              ·{" "}
                              {new Date(p.createdAt).toLocaleDateString(
                                locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                              )}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                p.status === "approved"
                                  ? "bg-emerald-500/15 text-emerald-600"
                                  : p.status === "rejected"
                                    ? "bg-rose-500/15 text-rose-600"
                                    : "bg-amber-500/15 text-amber-600"
                              }`}
                            >
                              {p.status === "approved"
                                ? dict.admin.payments.approvedTab
                                : p.status === "rejected"
                                  ? dict.admin.payments.rejectedTab
                                  : dict.admin.payments.pendingTab}
                            </span>

                            {p.receiptUrl && (
                              <a
                                href={p.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary text-xs font-bold hover:underline"
                              >
                                {dict.payments.viewReceipt} ↗
                              </a>
                            )}
                          </div>
                        </div>

                        {p.status === "rejected" && p.rejectReason && (
                          <div className="mt-2 rounded bg-rose-500/10 p-2 text-xs font-semibold text-rose-600">
                            {dict.payments.rejectReasonAlert} {p.rejectReason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pay Next Due / Re-upload Receipt Section */}
              {canPayNext && (
                <div className="border-line bg-surface-2/20 border-t p-5">
                  {activeUploadOrderId === order.id ? (
                    <div className="border-primary/20 bg-surface space-y-4 rounded-[var(--radius-control)] border p-4">
                      <div className="flex items-center justify-between">
                        <h4 className="font-display text-ink text-sm font-bold">
                          {dict.payments.payDue} - {dict.checkout.uploadReceiptTitle}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveUploadOrderId(null);
                            setUploadFile(null);
                          }}
                          className="text-muted hover:text-ink text-xs"
                        >
                          ✕ {dict.admin.payments.cancel}
                        </button>
                      </div>

                      <div className="bg-surface-2/60 rounded p-3 text-xs">
                        <div className="text-muted">
                          {dict.checkout.bankName}: <span className="text-ink font-bold">{bankName}</span> ·{" "}
                          {dict.checkout.iban}: <span className="text-ink font-mono font-bold">{bankDetails.iban}</span>
                        </div>
                      </div>

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={handleFileSelect}
                        className="border-line text-ink block w-full rounded border p-2 text-xs"
                      />

                      {errorMessage && (
                        <div className="rounded bg-rose-500/10 p-2 text-xs font-medium text-rose-500">
                          {errorMessage}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handlePayNext(order.id)}
                          disabled={submitting || !uploadFile}
                          className="bg-primary text-primary-ink flex min-h-[44px] flex-1 items-center justify-center rounded-[var(--radius-control)] px-4 py-2 text-xs font-bold transition-colors disabled:opacity-50"
                        >
                          {submitting ? dict.checkout.uploading : dict.checkout.submitPayment}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveUploadOrderId(null);
                            setUploadFile(null);
                          }}
                          className="border-line bg-surface text-ink rounded-[var(--radius-control)] border px-4 py-2 text-xs font-bold"
                        >
                          {dict.admin.payments.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-muted text-sm">
                        {locale === "ar"
                          ? paymobEnabled
                            ? "عليك قسط تقدر تدفعه دلوقتي: بتحويل بنكي أو بالبطاقة."
                            : "عليك قسط تقدر تدفعه دلوقتي بتحويل بنكي."
                          : paymobEnabled
                            ? "You have an installment to pay now: bank transfer or card."
                            : "You have an installment to pay now by bank transfer."}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {
                          <button
                            type="button"
                            onClick={() => payByCard(order.id)}
                            disabled={!paymobEnabled || cardOrderId === order.id}
                            className="border-primary text-primary flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] border px-4 py-2 text-sm font-bold disabled:opacity-50"
                          >
                            {cardOrderId === order.id
                              ? locale === "ar"
                                ? "بنجهّز صفحة الدفع..."
                                : "Preparing..."
                              : !paymobEnabled
                                ? locale === "ar"
                                  ? "البطاقة قريبًا"
                                  : "Card: soon"
                                : locale === "ar"
                                  ? "ادفع بالبطاقة"
                                  : "Pay by card"}
                          </button>
                        }
                        <button
                          type="button"
                          onClick={() => {
                            setActiveUploadOrderId(order.id);
                            setErrorMessage(null);
                          }}
                          className="bg-primary text-primary-ink flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] px-4 py-2 text-sm font-bold"
                        >
                          {dict.payments.payDue}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
