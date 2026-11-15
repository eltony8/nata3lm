"use client";

import { useState } from "react";
import Link from "next/link";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import type { ProductWithItems } from "@/server/modules/commerce/service/products.service";
import type { Quote } from "@/server/modules/commerce/service/orders.service";
import {
  previewCheckout,
  startCheckout,
  payByBankTransfer,
} from "@/server/modules/commerce/controller/commerce.controller";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";

type CheckoutClientProps = {
  locale: Locale;
  dict: Dictionary;
  product: NonNullable<ProductWithItems>;
  initialQuote: Quote;
  bankDetails: {
    bankNameAr: string;
    bankNameEn: string;
    accountName: string;
    iban: string;
  };
};

export function CheckoutClient({ locale, dict, product, initialQuote, bankDetails }: CheckoutClientProps) {
  const [plan, setPlan] = useState<"full" | "installments">("full");
  const [quote, setQuote] = useState<Quote>(initialQuote);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  // Checkout & Upload flow
  const [step, setStep] = useState<"review" | "payment">("review");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [copiedIban, setCopiedIban] = useState(false);

  const productTitle = locale === "ar" ? product.titleAr : product.titleEn;
  const bankName = locale === "ar" ? bankDetails.bankNameAr : bankDetails.bankNameEn;

  // Handle Plan Change
  async function handlePlanChange(newPlan: "full" | "installments") {
    setPlan(newPlan);
    setErrorMessage(null);
    try {
      const res = await previewCheckout(product.id, newPlan, {
        couponCode: couponCode.trim() || undefined,
      });
      if (res.ok && res.data) {
        setQuote(res.data);
      }
    } catch {
      // Fallback
    }
  }

  // Handle Coupon Application
  async function handleApplyCoupon() {
    if (!couponCode.trim()) return;
    setApplyingCoupon(true);
    setCouponError(null);
    try {
      const res = await previewCheckout(product.id, plan, {
        couponCode: couponCode.trim(),
      });
      if (res.ok && res.data) {
        setQuote(res.data);
        if (res.data.couponDiscount === 0) {
          setCouponError(locale === "ar" ? "الكوبون غير صالح لهذا المنتج" : "Coupon not valid for this product");
        }
      } else {
        setCouponError(locale === "ar" ? "كوبون غير صالح" : "Invalid coupon code");
      }
    } catch {
      setCouponError(locale === "ar" ? "تعذر تطبيق الكوبون" : "Failed to apply coupon");
    } finally {
      setApplyingCoupon(false);
    }
  }

  // Handle File Selection
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setErrorMessage(null);

    const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
    if (!allowed.includes(selected.type)) {
      setErrorMessage(dict.errors.upload.type);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setErrorMessage(dict.errors.upload.size);
      return;
    }

    setFile(selected);
    if (selected.type.startsWith("image/")) {
      const url = URL.createObjectURL(selected);
      setFilePreview(url);
    } else {
      setFilePreview(null);
    }
  }

  // Copy IBAN
  function handleCopyIban() {
    if (!bankDetails.iban) return;
    navigator.clipboard.writeText(bankDetails.iban);
    setCopiedIban(true);
    setTimeout(() => setCopiedIban(false), 2500);
  }

  // Submit Order and Payment
  async function handleSubmitOrder() {
    if (!file) {
      setErrorMessage(
        locale === "ar" ? "يرجى رفع إيصال التحويل البنكي للمتابعة." : "Please upload the payment receipt to proceed.",
      );
      return;
    }

    setSubmitting(true);
    setUploading(true);
    setErrorMessage(null);

    try {
      // 1. Upload receipt file
      const upRes = await startUpload({
        purpose: "receipt",
        name: file.name,
        mime: file.type,
        size: file.size,
      });

      if (!upRes.ok) {
        const errKey = upRes.error?.replace("upload.", "") as keyof typeof dict.errors.upload;
        setErrorMessage(dict.errors.upload[errKey] || dict.errors.upload.missing);
        setSubmitting(false);
        setUploading(false);
        return;
      }

      const { fileId, uploadUrl } = upRes.data;

      // PUT file to S3
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!putRes.ok) {
        setErrorMessage(dict.errors.upload.missing);
        setSubmitting(false);
        setUploading(false);
        return;
      }

      // Confirm upload
      const confRes = await finishUpload(fileId);
      if (!confRes.ok) {
        setErrorMessage(dict.errors.upload.mismatch);
        setSubmitting(false);
        setUploading(false);
        return;
      }

      setUploading(false);

      // 2. Start Checkout (create order)
      const orderRes = await startCheckout(product.id, plan, {
        couponCode: couponCode.trim() || undefined,
      });

      if (!orderRes.ok) {
        const errKey = orderRes.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[errKey] || dict.errors.server);
        setSubmitting(false);
        return;
      }

      const orderId = orderRes.data.orderId;

      // 3. Submit payment by bank transfer
      const payRes = await payByBankTransfer(orderId, fileId);
      if (!payRes.ok) {
        const errKey = payRes.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[errKey] || dict.errors.server);
        setSubmitting(false);
        return;
      }

      setIsSuccess(true);
    } catch {
      setErrorMessage(dict.errors.server);
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  }

  if (isSuccess) {
    return (
      <div className="border-line bg-surface mx-auto max-w-xl rounded-[var(--radius-card)] border p-8 text-center shadow-md">
        <div className="bg-signal-soft/40 text-signal-ink mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full text-3xl">
          ✓
        </div>
        <h2 className="font-display text-ink mb-2 text-2xl font-bold">{dict.checkout.underReviewTitle}</h2>
        <p className="text-muted mb-8 text-sm leading-relaxed">{dict.checkout.underReviewDesc}</p>
        <Link
          href={`/${locale}/app/payments`}
          className="bg-primary hover:bg-primary-hover text-surface inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-8 py-3 text-sm font-bold no-underline transition-colors"
        >
          {dict.checkout.myOrdersButton}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Product Summary Header */}
      <div className="border-line bg-surface flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-6 sm:flex-row sm:items-center">
        <div>
          <span className="border-line bg-surface-2 text-muted mb-2 inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold">
            {dict.checkout.title}
          </span>
          <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{productTitle}</h1>
        </div>
        <div className="text-end">
          <div className="text-muted text-xs">{dict.checkout.total}</div>
          <div className="font-display text-primary text-3xl font-black">{formatSar(quote.total, locale)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Plan & Details / Payment */}
        <div className="space-y-6 lg:col-span-7">
          {step === "review" && (
            <>
              {/* Payment Plan Selector */}
              {product.installmentsAllowed && (
                <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                  <h2 className="font-display text-ink mb-4 text-base font-bold">{dict.checkout.planTitle}</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handlePlanChange("full")}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-[var(--radius-control)] border p-3 text-sm font-bold transition-all ${
                        plan === "full"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-line bg-surface text-ink hover:bg-surface-2"
                      }`}
                    >
                      <span>{dict.checkout.planFull}</span>
                      <span className="text-muted text-xs font-normal">{formatSar(product.priceHalalas, locale)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlanChange("installments")}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-[var(--radius-control)] border p-3 text-sm font-bold transition-all ${
                        plan === "installments"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-line bg-surface text-ink hover:bg-surface-2"
                      }`}
                    >
                      <span>{dict.checkout.planInstallments}</span>
                      <span className="text-muted text-xs font-normal">
                        {product.installmentDates.length || 3} {locale === "ar" ? "أقساط مجدولة" : "installments"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Installment Schedule */}
              {plan === "installments" && quote.schedule && quote.schedule.length > 0 && (
                <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                  <h3 className="font-display text-ink mb-4 text-base font-bold">{dict.checkout.scheduleTitle}</h3>
                  <div className="divide-line divide-y overflow-hidden rounded-[var(--radius-control)] border text-sm">
                    {quote.schedule.map((s, idx) => (
                      <div key={s.seq} className="bg-surface flex items-center justify-between p-3">
                        <div className="flex items-center gap-2">
                          <span className="border-line bg-surface-2 text-ink flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">
                            {s.seq}
                          </span>
                          <span className="text-ink font-medium">
                            {idx === 0 ? dict.checkout.dueNow : dict.checkout.seq + ` ${s.seq}`}
                          </span>
                        </div>
                        <div className="text-end">
                          <span className="font-display text-ink font-bold">{formatSar(s.amount, locale)}</span>
                          {idx > 0 && (
                            <span className="text-muted block text-xs">
                              {new Date(s.dueAt).toLocaleDateString(locale === "ar" ? "ar-SA" : "en-US")}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Coupon Form */}
              <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                <label htmlFor="coupon" className="text-ink mb-2 block text-sm font-bold">
                  {locale === "ar" ? "كوبون الخصم" : "Discount Coupon"}
                </label>
                <div className="flex gap-2">
                  <input
                    id="coupon"
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder={locale === "ar" ? "أدخل الكود إن وجد..." : "Enter coupon code..."}
                    className="border-line bg-surface text-ink placeholder:text-muted/60 focus:border-primary flex-1 rounded-[var(--radius-control)] border px-4 py-2.5 text-sm uppercase transition-colors"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={applyingCoupon || !couponCode.trim()}
                    className="bg-surface-2 hover:bg-surface-3 text-ink border-line flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-5 text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    {applyingCoupon ? "..." : locale === "ar" ? "تطبيق" : "Apply"}
                  </button>
                </div>
                {couponError && <p className="mt-2 text-xs font-medium text-rose-500">{couponError}</p>}
                {quote.couponDiscount > 0 && (
                  <p className="text-signal-ink mt-2 text-xs font-medium">
                    ✓ {locale === "ar" ? "تم تطبيق الخصم بنجاح!" : "Coupon applied successfully!"}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setStep("payment")}
                className="bg-primary hover:bg-primary-hover text-surface flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 py-3.5 text-center text-base font-bold shadow-sm transition-colors"
              >
                {locale === "ar" ? "المتابعة للدفع والتحويل البنكي" : "Continue to Payment"}
              </button>
            </>
          )}

          {step === "payment" && (
            <>
              {/* Bank Transfer Details */}
              <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-ink text-base font-bold">{dict.checkout.bankDetailsTitle}</h3>
                  <button
                    type="button"
                    onClick={() => setStep("review")}
                    className="text-primary text-xs font-semibold hover:underline"
                  >
                    {locale === "ar" ? "← العودة لتعديل الخطة" : "← Back to review"}
                  </button>
                </div>

                <div className="bg-surface-2/60 space-y-3 rounded-[var(--radius-control)] p-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">{dict.checkout.bankName}:</span>
                    <span className="text-ink font-bold">{bankName || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">{dict.checkout.accountName}:</span>
                    <span className="text-ink font-bold">{bankDetails.accountName || "—"}</span>
                  </div>
                  <div className="border-line border-t pt-3">
                    <span className="text-muted block text-xs">{dict.checkout.iban}:</span>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-ink font-mono text-sm font-bold select-all">{bankDetails.iban || "—"}</span>
                      {bankDetails.iban && (
                        <button
                          type="button"
                          onClick={handleCopyIban}
                          className="bg-surface hover:bg-surface-2 text-ink border-line rounded border px-2.5 py-1 text-xs font-medium"
                        >
                          {copiedIban ? dict.checkout.copied : dict.checkout.copy}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Receipt Upload Section */}
              <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                <h3 className="font-display text-ink mb-2 text-base font-bold">{dict.checkout.uploadReceiptTitle}</h3>
                <p className="text-muted mb-4 text-xs leading-relaxed">{dict.checkout.uploadPrompt}</p>

                <div className="border-line hover:bg-surface-2/40 relative flex flex-col items-center justify-center rounded-[var(--radius-card)] border-2 border-dashed p-6 text-center transition-colors">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={handleFileSelect}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                  {file ? (
                    <div className="space-y-2">
                      {filePreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={filePreview}
                          alt="Receipt Preview"
                          className="mx-auto max-h-40 rounded object-contain shadow-xs"
                        />
                      ) : (
                        <div className="text-primary text-3xl">📄</div>
                      )}
                      <p className="text-ink text-sm font-bold">{file.name}</p>
                      <p className="text-muted text-xs">{(file.size / 1024).toFixed(1)} KB</p>
                      <span className="text-signal-ink inline-block text-xs font-semibold">
                        ✓ {dict.checkout.fileReady}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="text-muted mx-auto mb-2 text-3xl">📤</div>
                      <p className="text-ink text-sm font-bold">
                        {locale === "ar" ? "اضغط لاختيار ملف الإيصال" : "Click to select receipt file"}
                      </p>
                      <p className="text-muted text-xs">PNG, JPG, WEBP, PDF (max 5 MB)</p>
                    </div>
                  )}
                </div>

                {errorMessage && (
                  <div className="mt-4 rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-xs font-medium text-rose-500">
                    {errorMessage}
                  </div>
                )}
              </div>

              {/* Submit Payment Button */}
              <button
                type="button"
                onClick={handleSubmitOrder}
                disabled={submitting || !file}
                className="bg-primary hover:bg-primary-hover text-surface flex min-h-[48px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 py-3.5 text-center text-base font-bold shadow-md transition-colors disabled:opacity-50"
              >
                {submitting
                  ? uploading
                    ? dict.checkout.uploading
                    : locale === "ar"
                      ? "جاري تأكيد الطلب..."
                      : "Confirming order..."
                  : dict.checkout.submitPayment}
              </button>
            </>
          )}
        </div>

        {/* Right Column: Order Summary Card */}
        <div className="lg:col-span-5">
          <div className="border-line bg-surface sticky top-6 space-y-4 rounded-[var(--radius-card)] border p-6 shadow-xs">
            <h3 className="font-display text-ink text-lg font-bold">{dict.checkout.summaryTitle}</h3>

            <div className="divide-line divide-y text-sm">
              <div className="flex justify-between py-2.5">
                <span className="text-muted">{dict.checkout.subtotal}</span>
                <span className="text-ink font-semibold">{formatSar(quote.subtotal, locale)}</span>
              </div>

              {quote.couponDiscount > 0 && (
                <div className="text-signal-ink flex justify-between py-2.5 font-semibold">
                  <span>{dict.checkout.discount}</span>
                  <span>-{formatSar(quote.couponDiscount, locale)}</span>
                </div>
              )}

              <div className="flex justify-between py-3 text-base font-bold">
                <span className="text-ink">{dict.checkout.total}</span>
                <span className="font-display text-primary text-xl font-black">{formatSar(quote.total, locale)}</span>
              </div>
            </div>

            {plan === "installments" && quote.schedule && (
              <div className="bg-surface-2 rounded-[var(--radius-control)] p-3 text-xs">
                <div className="text-muted mb-1 font-semibold">{dict.checkout.dueNow}:</div>
                <div className="font-display text-ink text-base font-bold">
                  {formatSar(quote.schedule[0]?.amount ?? quote.total, locale)}
                </div>
              </div>
            )}

            <div className="border-line border-t pt-4 text-center">
              <Link href={`/${locale}/app/redeem`} className="text-primary text-xs font-bold hover:underline">
                {dict.checkout.haveCode} {dict.checkout.redeemHere}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
