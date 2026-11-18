"use client";

import { useState } from "react";
import Link from "next/link";
import type { Locale } from "@shared/i18n";
import { formatSar } from "@shared/money";
import type { WalletViewDto } from "@/server/modules/commerce/dto/wallet.dto";
import { topupWalletByBank, topupWalletByCard } from "@/server/modules/commerce/controller/wallet.controller";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";

type Props = {
  locale: Locale;
  wallet: WalletViewDto;
  bankDetails: { bankNameAr: string; bankNameEn: string; accountName: string; iban: string };
  cardEnabled: boolean;
};

const KIND_LABEL: Record<string, { ar: string; en: string }> = {
  wallet_topup: { ar: "شحن رصيد", en: "Top-up" },
  referral_credit: { ar: "رصيد دعوة صديق", en: "Referral credit" },
  loyalty_credit: { ar: "تحويل نقاط", en: "Points converted" },
  credit_spent: { ar: "صرف في الدفع", en: "Spent at checkout" },
};
const STATUS_LABEL = {
  pending_review: { ar: "قيد المراجعة", en: "Under review" },
  approved: { ar: "تم", en: "Done" },
  rejected: { ar: "مرفوض", en: "Rejected" },
} as const;

/** Student wallet: balance, add money (bank transfer or card), history. */
export function WalletClient({ locale, wallet, bankDetails, cardEnabled }: Props) {
  const ar = locale === "ar";
  const [method, setMethod] = useState<"bank" | "card">("bank");
  const [amount, setAmount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const halalas = Math.round(Number(amount) * 100);
  const range = `${formatSar(wallet.minTopup, locale)} – ${formatSar(wallet.maxTopup, locale)}`;
  const t = (a: string, e: string) => (ar ? a : e);

  async function submit() {
    setError(null);
    setDone(false);
    if (!Number.isFinite(halalas) || halalas < wallet.minTopup || halalas > wallet.maxTopup) {
      setError(t(`المبلغ لازم يكون بين ${range}`, `Amount must be between ${range}`));
      return;
    }
    setBusy(true);
    try {
      if (method === "card") {
        const res = await topupWalletByCard(halalas, locale);
        if (res.ok) {
          window.location.assign(res.data.url);
          return;
        }
        setError(t("الدفع بالكارت مش متاح دلوقتي.", "Card payment is unavailable right now."));
        return;
      }
      if (!file) {
        setError(t("ارفع صورة الإيصال الأول.", "Upload the receipt first."));
        return;
      }
      const up = await startUpload({ purpose: "receipt", name: file.name, mime: file.type, size: file.size });
      if (!up.ok || !up.data) {
        setError(t("الرفع فشل، جرّب تاني.", "Upload failed, try again."));
        return;
      }
      const put = await fetch(up.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) {
        setError(t("الرفع فشل، جرّب تاني.", "Upload failed, try again."));
        return;
      }
      await finishUpload(up.data.fileId);
      const res = await topupWalletByBank(halalas, up.data.fileId);
      if (!res.ok) {
        setError(t("الطلب اترفض، راجع المبلغ والإيصال.", "Request rejected, check the amount and receipt."));
        return;
      }
      setDone(true);
      setAmount("");
      setFile(null);
    } catch {
      setError(t("حصلت مشكلة، جرّب تاني.", "Something went wrong, try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="bg-deep text-deep-ink rounded-[var(--radius-card)] p-6">
        <p className="text-sm opacity-90">{t("رصيد محفظتك", "Your wallet balance")}</p>
        <p className="mt-1 text-4xl font-black" dir="ltr">
          {formatSar(wallet.balance, locale)}
        </p>
        <p className="mt-2 text-xs opacity-90">
          {t("بتصرفه وانت بتشترك في أي مادة من صفحة الدفع.", "Spend it when you subscribe to any subject at checkout.")}
        </p>
      </div>

      <section className="border-line bg-surface rounded-2xl border p-5 shadow-sm">
        <h2 className="text-lg font-bold">{t("اشحن رصيدك", "Add money")}</h2>
        <div className="mt-4 grid gap-4">
          <label className="grid gap-1 text-sm font-medium">
            {t("المبلغ (ريال)", "Amount (SAR)")}
            <input
              type="number"
              min={wallet.minTopup / 100}
              max={wallet.maxTopup / 100}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              dir="ltr"
              className="border-line bg-surface-2 h-11 rounded-xl border px-3"
            />
            <span className="text-muted text-xs">{range}</span>
          </label>

          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {(
              [
                ["bank", t("تحويل بنكي", "Bank transfer")],
                ["card", t("كارت / مدى", "Card / mada")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={method === id}
                onClick={() => setMethod(id)}
                className={`min-h-11 rounded-xl border px-3 text-sm font-bold ${method === id ? "border-primary bg-primary/10 text-primary" : "border-line"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {method === "bank" ? (
            <div className="grid gap-3">
              <div className="bg-surface-2 rounded-xl p-3 text-sm">
                <p className="font-bold">{ar ? bankDetails.bankNameAr : bankDetails.bankNameEn}</p>
                <p>{bankDetails.accountName}</p>
                <p dir="ltr" className="font-mono text-xs break-all">
                  {bankDetails.iban}
                </p>
              </div>
              <label className="grid gap-1 text-sm font-medium">
                {t("صورة الإيصال", "Receipt")}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="peer sr-only"
                />
                <span className="border-line-strong peer-focus-visible:outline-primary text-muted flex min-h-11 items-center rounded-xl border border-dashed px-3 text-sm peer-focus-visible:outline-2">
                  {file ? file.name : t("اضغط لاختيار صورة أو PDF", "Tap to choose an image or PDF")}
                </span>
              </label>
              <p className="text-muted text-xs">
                {t(
                  "بنراجع الإيصال ونضيف الرصيد بعد التأكيد.",
                  "We review the receipt and add the balance once confirmed.",
                )}
              </p>
            </div>
          ) : cardEnabled ? (
            <p className="text-muted text-sm">
              {t(
                "هتتحول لصفحة الدفع الآمنة، والرصيد بيتضاف أول ما الدفع يتأكد.",
                "You will be redirected to the secure page; the balance is added once the payment is confirmed.",
              )}
            </p>
          ) : (
            <p className="bg-surface-2 rounded-xl p-3 text-sm">
              {t(
                "الدفع بالكارت هيتفعّل قريب. استخدم التحويل البنكي دلوقتي.",
                "Card payment is coming soon. Use bank transfer for now.",
              )}
            </p>
          )}

          {error ? (
            <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-300">
              {error}
            </p>
          ) : null}
          {done ? (
            <p role="status" className="text-primary text-sm font-medium">
              {t("وصلنا طلبك، هنراجعه ونضيف الرصيد.", "Request received; we will review it and add the balance.")}
            </p>
          ) : null}

          <button
            type="button"
            onClick={submit}
            disabled={busy || (method === "card" && !cardEnabled)}
            className="bg-primary text-primary-ink min-h-11 rounded-xl px-5 font-bold disabled:opacity-50"
          >
            {busy
              ? t("لحظة...", "Please wait...")
              : method === "card"
                ? t("ادفع بالكارت", "Pay by card")
                : t("ابعت الطلب", "Send request")}
          </button>
        </div>
      </section>

      {wallet.topups.length > 0 ? (
        <section className="border-line bg-surface rounded-2xl border p-5 shadow-sm">
          <h2 className="text-lg font-bold">{t("طلبات الشحن", "Top-up requests")}</h2>
          <ul className="divide-line mt-3 divide-y">
            {wallet.topups.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="font-bold" dir="ltr">
                  {formatSar(x.amount, locale)}
                </span>
                <span className="text-muted">
                  {x.method === "paymob"
                    ? t("كارت", "Card")
                    : x.method === "manual"
                      ? t("من الإدارة", "By admin")
                      : t("تحويل بنكي", "Bank transfer")}
                </span>
                <span
                  className={
                    x.status === "rejected"
                      ? "text-rose-600 dark:text-rose-300"
                      : x.status === "approved"
                        ? "text-primary"
                        : "text-muted"
                  }
                >
                  {STATUS_LABEL[x.status][locale]}
                  {x.rejectReason ? ` — ${x.rejectReason}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="border-line bg-surface rounded-2xl border p-5 shadow-sm">
        <h2 className="text-lg font-bold">{t("حركة الرصيد", "Balance history")}</h2>
        {wallet.entries.length === 0 ? (
          <p className="text-muted mt-3 text-sm">{t("لسه مفيش حركات.", "No activity yet.")}</p>
        ) : (
          <ul className="divide-line mt-3 divide-y">
            {wallet.entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <span>{(KIND_LABEL[e.kind] ?? { ar: e.kind, en: e.kind })[locale]}</span>
                <span
                  className={`font-bold ${e.amount < 0 ? "text-rose-600 dark:text-rose-300" : "text-primary"}`}
                  dir="ltr"
                >
                  {e.amount < 0 ? "-" : "+"}
                  {formatSar(Math.abs(e.amount), locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-muted mt-4 text-xs">
          {t("عندك نقاط؟ ", "Have points? ")}
          <Link href={`/${locale}/app/redeem`} className="text-primary font-bold hover:underline">
            {t("حوّلها لرصيد", "Convert them to balance")}
          </Link>
        </p>
      </section>
    </div>
  );
}
