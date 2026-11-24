"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatSar } from "@shared/money";
import type { ProductWithItems } from "@/server/modules/commerce/service/products.service";
import type { Quote } from "@/server/modules/commerce/service/orders.service";
import {
  previewCheckout,
  startCheckout,
  payByBankTransfer,
  payWithPaymob,
  payWithMoyasar,
} from "@/server/modules/commerce/controller/commerce.controller";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";
import { redeemPointsAction } from "@/server/modules/loyalty/controller/loyalty.controller";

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
  /** Paymob is configured: offer card payment as a second method. */
  paymobEnabled?: boolean;
  /** Moyasar is configured: offer mada, Apple Pay, cards. */
  moyasarEnabled?: boolean;
  /** The student's wallet balance (halalas) and loyalty points, for paying with them. */
  walletBalance?: number;
  points?: { enabled: boolean; balance: number; minRedeem: number; pointsPerSar: number };
};

export function CheckoutClient({
  locale,
  dict,
  product,
  initialQuote,
  bankDetails,
  paymobEnabled = false,
  moyasarEnabled = false,
  walletBalance = 0,
  points,
}: CheckoutClientProps) {
  const router = useRouter();
  const ar = locale === "ar";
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
  const [method, setMethod] = useState<"bank" | "paymob" | "moyasar">(
    moyasarEnabled ? "moyasar" : paymobEnabled ? "paymob" : "bank",
  );
  const [copiedIban, setCopiedIban] = useState(false);
  const [useCredit, setUseCredit] = useState(false);
  const [wallet, setWallet] = useState(walletBalance);
  const [pts, setPts] = useState(points?.balance ?? 0);
  const [redeeming, setRedeeming] = useState(false);

  const productTitle = locale === "ar" ? product.titleAr : product.titleEn;
  const bankName = locale === "ar" ? bankDetails.bankNameAr : bankDetails.bankNameEn;

  // Handle Plan Change
  async function handlePlanChange(newPlan: "full" | "installments") {
    setPlan(newPlan);
    setErrorMessage(null);
    try {
      const res = await previewCheckout(product.id, newPlan, {
        couponCode: couponCode.trim() || undefined,
        useCredit,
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
        useCredit,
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

  async function refreshQuote(nextUseCredit: boolean) {
    try {
      const res = await previewCheckout(product.id, plan, {
        couponCode: couponCode.trim() || undefined,
        useCredit: nextUseCredit,
      });
      if (res.ok && res.data) setQuote(res.data);
    } catch {
      // keep the current numbers
    }
  }

  async function toggleCredit(on: boolean) {
    setUseCredit(on);
    await refreshQuote(on);
  }

  // Turn loyalty points into wallet balance (the admin sets the minimum), then spend it here.
  async function redeemAllPoints() {
    if (!points) return;
    setRedeeming(true);
    setErrorMessage(null);
    try {
      const res = await redeemPointsAction(pts);
      if (!res.ok) {
        setErrorMessage(ar ? "مقدرناش نحوّل النقاط دلوقتي." : "Could not convert the points right now.");
        return;
      }
      setWallet((w) => w + res.data.creditHalalas);
      setPts(res.data.balance);
      setUseCredit(true);
      await refreshQuote(true);
    } finally {
      setRedeeming(false);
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
  // Order first: a zero total (full coupon or credit) is paid by the server at once and needs no
  // receipt. Otherwise the receipt is uploaded and attached to the order's first due.
  async function handleSubmitOrder() {
    const free = quote.total === 0;
    if (!free && !file) {
      setErrorMessage(
        locale === "ar" ? "ارفع إيصال التحويل البنكي عشان نكمّل." : "Upload the bank transfer receipt to continue.",
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    const commerceError = (code?: string) => {
      const key = code?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
      return dict.errors.commerce[key] || dict.errors.server;
    };

    try {
      // 1. Create the order (the server prices it again; the browser's numbers are never trusted).
      const orderRes = await startCheckout(product.id, plan, { couponCode: couponCode.trim() || undefined, useCredit });
      if (!orderRes.ok) {
        setErrorMessage(commerceError(orderRes.error));
        return;
      }
      if (orderRes.data.paid) {
        setIsSuccess(true);
        router.refresh();
        return;
      }
      const orderId = orderRes.data.orderId;

      // 2. Upload the receipt: register it, send the bytes, confirm the stored size.
      setUploading(true);
      const upRes = await startUpload({ purpose: "receipt", name: file!.name, mime: file!.type, size: file!.size });
      if (!upRes.ok) {
        const errKey = upRes.error?.replace("upload.", "") as keyof typeof dict.errors.upload;
        setErrorMessage(dict.errors.upload[errKey] || dict.errors.upload.missing);
        return;
      }
      const { fileId, uploadUrl } = upRes.data;
      const putRes = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file!.type }, body: file });
      if (!putRes.ok) {
        setErrorMessage(dict.errors.upload.missing);
        return;
      }
      const confRes = await finishUpload(fileId);
      if (!confRes.ok) {
        setErrorMessage(dict.errors.upload.mismatch);
        return;
      }
      setUploading(false);

      // 3. Attach the receipt to the order's next due (admin reviews it).
      const payRes = await payByBankTransfer(orderId, fileId);
      if (!payRes.ok) {
        setErrorMessage(commerceError(payRes.error));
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

  // Card payment through Paymob: create the order, then go to Paymob's hosted page.
  async function handlePaymob() {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const orderRes = await startCheckout(product.id, plan, { couponCode: couponCode.trim() || undefined, useCredit });
      if (!orderRes.ok) {
        const key = orderRes.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[key] || dict.errors.server);
        return;
      }
      if (orderRes.data.paid) {
        setIsSuccess(true);
        router.refresh();
        return;
      }
      const res = await payWithPaymob(orderRes.data.orderId, locale);
      if (!res.ok) {
        const key = res.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[key] || dict.errors.server);
        return;
      }
      window.location.assign(res.data.url);
    } catch {
      setErrorMessage(dict.errors.server);
    } finally {
      setSubmitting(false);
    }
  }

  // Card/Apple Pay payment through Moyasar: create the order, then go to Moyasar's hosted invoice.
  async function handleMoyasar() {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const orderRes = await startCheckout(product.id, plan, { couponCode: couponCode.trim() || undefined, useCredit });
      if (!orderRes.ok) {
        const key = orderRes.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[key] || dict.errors.server);
        return;
      }
      if (orderRes.data.paid) {
        setIsSuccess(true);
        router.refresh();
        return;
      }
      const res = await payWithMoyasar(orderRes.data.orderId, locale);
      if (!res.ok) {
        const key = res.error?.replace("commerce.", "") as keyof typeof dict.errors.commerce;
        setErrorMessage(dict.errors.commerce[key] || dict.errors.server);
        return;
      }
      window.location.assign(res.data.url);
    } catch {
      setErrorMessage(dict.errors.server);
    } finally {
      setSubmitting(false);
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
                              {new Date(s.dueAt).toLocaleDateString(
                                locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                              )}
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

              {/* Wallet and points */}
              {(wallet > 0 || (points?.enabled ?? false)) && (
                <div className="border-line bg-surface space-y-4 rounded-[var(--radius-card)] border p-6">
                  {wallet > 0 && (
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={useCredit}
                        onChange={(e) => void toggleCredit(e.target.checked)}
                        className="size-5"
                      />
                      <span className="text-sm">
                        <span className="text-ink block font-bold">
                          {ar ? "ادفع من رصيد محفظتي" : "Pay from my wallet"}
                        </span>
                        <span className="text-muted block text-xs">
                          {ar ? "الرصيد المتاح: " : "Available: "}
                          {formatSar(wallet, locale)}
                        </span>
                      </span>
                    </label>
                  )}
                  {points?.enabled && (
                    <div className="bg-surface-2 rounded-[var(--radius-control)] p-3 text-sm">
                      <p className="text-ink font-bold">{ar ? `نقاطك: ${pts}` : `Your points: ${pts}`}</p>
                      {pts >= points.minRedeem && Math.floor(pts / points.pointsPerSar) >= 1 ? (
                        <button
                          type="button"
                          onClick={redeemAllPoints}
                          disabled={redeeming}
                          className="text-primary mt-1 min-h-[44px] text-start text-sm font-bold hover:underline disabled:opacity-50"
                        >
                          {ar
                            ? `حوّل النقاط لخصم ${formatSar(Math.floor(pts / points.pointsPerSar) * 100, locale)}`
                            : `Convert points to ${formatSar(Math.floor(pts / points.pointsPerSar) * 100, locale)} discount`}
                        </button>
                      ) : (
                        <p className="text-muted mt-1 text-xs">
                          {ar
                            ? `تقدر تستخدم نقاطك في الدفع لما توصل ${points.minRedeem} نقطة، فاضل ${Math.max(points.minRedeem - pts, 0)}.`
                            : `You can use points at checkout from ${points.minRedeem} points; ${Math.max(points.minRedeem - pts, 0)} to go.`}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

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
              {
                <fieldset className="border-line bg-surface rounded-[var(--radius-card)] border p-4">
                  <legend className="text-ink px-1 text-sm font-bold">{ar ? "طريقة الدفع" : "Payment method"}</legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        [
                          "moyasar",
                          ar ? "ميسّر (Moyasar)" : "Moyasar",
                          !moyasarEnabled
                            ? ar
                              ? "هتتفعّل قريب"
                              : "Coming soon"
                            : ar
                              ? "مدى، Apple Pay، بطاقات: فوري"
                              : "mada, Apple Pay, cards: instant",
                        ],
                        [
                          "paymob",
                          ar ? "بطاقة (Paymob)" : "Card (Paymob)",
                          !paymobEnabled
                            ? ar
                              ? "هتتفعّل قريب"
                              : "Coming soon"
                            : ar
                              ? "مدى، فيزا، ماستركارد: فوري"
                              : "mada, Visa, Mastercard: instant",
                        ],
                        [
                          "bank",
                          ar ? "تحويل بنكي" : "Bank transfer",
                          ar ? "ترفع الإيصال والإدارة تراجعه" : "Upload the receipt; we review it",
                        ],
                      ] as const
                    ).map(([value, label, hint]) => (
                      <label
                        key={value}
                        className={`flex min-h-[64px] cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border p-3 ${method === value ? "border-primary bg-primary-soft" : "border-line"}`}
                      >
                        <input
                          type="radio"
                          name="method"
                          value={value}
                          checked={method === value}
                          disabled={(value === "moyasar" && !moyasarEnabled) || (value === "paymob" && !paymobEnabled)}
                          onChange={() => setMethod(value)}
                          className="mt-1 size-4"
                        />
                        <span>
                          <span className="text-ink block text-sm font-bold">{label}</span>
                          <span className="text-muted block text-xs">{hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              }

              {method === "moyasar" ? (
                <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <span className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-full text-base font-bold">
                      💳
                    </span>
                    <div>
                      <h4 className="text-ink text-sm font-bold">
                        {ar ? "الدفع الإلكتروني عبر Moyasar" : "Instant payment with Moyasar"}
                      </h4>
                      <p className="text-muted text-xs">
                        {ar ? "مدى، Apple Pay، فيزا، ماستركارد" : "mada, Apple Pay, Visa, Mastercard"}
                      </p>
                    </div>
                  </div>
                  <p className="text-ink text-sm leading-relaxed">
                    {ar
                      ? "هتتحول لصفحة الدفع الآمنة والمشفرة من Moyasar. بعد الدفع، يتم تفعيل اشتراكك فوراً خلال ثوانٍ معدودة."
                      : "You will be redirected to Moyasar's encrypted payment page. Once paid, your access activates immediately."}
                  </p>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="mt-4 rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-sm font-medium text-rose-700 dark:text-rose-300"
                    >
                      {errorMessage}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleMoyasar}
                    disabled={submitting}
                    className="bg-primary text-primary-ink hover:bg-primary-hover mt-5 flex min-h-[48px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 text-base font-bold transition-colors disabled:opacity-50"
                  >
                    {submitting
                      ? ar
                        ? "بنجهّز صفحة الدفع..."
                        : "Preparing payment..."
                      : ar
                        ? `ادفع ${formatSar(quote.total, locale)} عبر Moyasar`
                        : `Pay ${formatSar(quote.total, locale)} with Moyasar`}
                  </button>
                </div>
              ) : method === "paymob" ? (
                <div className="border-line bg-surface rounded-[var(--radius-card)] border p-6">
                  <p className="text-ink text-sm leading-relaxed">
                    {ar
                      ? "هتتحول لصفحة الدفع الآمنة من Paymob. بعد ما الدفع ينجح، اشتراكك بيتفعّل لوحده خلال ثواني."
                      : "You'll go to Paymob's secure payment page. Once the payment succeeds, your access opens within seconds."}
                  </p>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="mt-4 rounded-[var(--radius-control)] bg-rose-500/10 p-3 text-sm font-medium text-rose-700 dark:text-rose-300"
                    >
                      {errorMessage}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handlePaymob}
                    disabled={submitting}
                    className="bg-primary text-primary-ink mt-5 flex min-h-[48px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 text-base font-bold disabled:opacity-50"
                  >
                    {submitting
                      ? ar
                        ? "بنجهّز صفحة الدفع..."
                        : "Preparing payment..."
                      : ar
                        ? `ادفع ${formatSar(quote.total, locale)} بالبطاقة`
                        : `Pay ${formatSar(quote.total, locale)} by card`}
                  </button>
                </div>
              ) : (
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
                          <span className="text-ink font-mono text-sm font-bold select-all">
                            {bankDetails.iban || "—"}
                          </span>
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
                    <h3 className="font-display text-ink mb-2 text-base font-bold">
                      {dict.checkout.uploadReceiptTitle}
                    </h3>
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
                    disabled={submitting || (!file && quote.total > 0)}
                    className="bg-primary text-primary-ink flex min-h-[48px] w-full items-center justify-center rounded-[var(--radius-control)] px-6 py-3.5 text-center text-base font-bold shadow-md transition-colors disabled:opacity-50"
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

              {quote.creditUsed > 0 && (
                <div className="text-signal-ink flex justify-between py-2.5 font-semibold">
                  <span>{ar ? "من رصيد المحفظة" : "From wallet"}</span>
                  <span>-{formatSar(quote.creditUsed, locale)}</span>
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
