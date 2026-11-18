"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import { formatSar } from "@shared/money";
import type { AdminTopupDto } from "@/server/modules/commerce/dto/wallet.dto";
import {
  adminCreditWalletAction,
  approveTopupAction,
  rejectTopupAction,
} from "@/server/modules/commerce/controller/wallet.controller";

type Props = {
  locale: Locale;
  topups: (AdminTopupDto & { receiptUrl: string | null })[];
  status: "pending_review" | "approved" | "rejected";
  canCredit: boolean;
};

/** Admin: review wallet top-ups and add money to a wallet by hand. */
export function AdminTopupsClient({ locale, topups, status, canCredit }: Props) {
  const t = (a: string, e: string) => (locale === "ar" ? a : e);
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  async function act(id: string, kind: "approve" | "reject") {
    setBusy(id);
    setMsg(null);
    const res = kind === "approve" ? await approveTopupAction(id) : await rejectTopupAction(id, reasons[id] ?? "");
    setBusy(null);
    if (!res.ok) {
      setMsg(t("ما اتنفذش (راجع السبب أو الحالة).", "Not done (check the reason or status)."));
      return;
    }
    router.refresh();
  }

  async function credit() {
    setMsg(null);
    const res = await adminCreditWalletAction({ email, amountHalalas: Math.round(Number(amount) * 100), note });
    if (!res.ok) {
      setMsg(t("ما اتضافش: راجع الإيميل والمبلغ.", "Not added: check the email and amount."));
      return;
    }
    setMsg(t("اتضاف الرصيد.", "Balance added."));
    setEmail("");
    setAmount("");
    setNote("");
    router.refresh();
  }

  const tabs = [
    ["pending_review", t("قيد المراجعة", "Pending")],
    ["approved", t("تمت", "Approved")],
    ["rejected", t("مرفوضة", "Rejected")],
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-black">{t("شحن المحافظ", "Wallet top-ups")}</h1>
      <nav className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <Link
            key={id}
            href={`/${locale}/admin/topups?status=${id}`}
            className={`min-h-11 rounded-xl border px-4 py-2.5 text-sm font-bold ${status === id ? "border-primary bg-primary/10 text-primary" : "border-line"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {msg ? (
        <p role="status" className="bg-surface rounded-xl p-3 text-sm font-medium">
          {msg}
        </p>
      ) : null}

      {topups.length === 0 ? (
        <p className="text-muted text-sm">{t("مفيش طلبات هنا.", "Nothing here.")}</p>
      ) : (
        <ul className="space-y-3">
          {topups.map((x) => (
            <li key={x.id} className="border-line bg-surface rounded-2xl border p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{x.userName}</p>
                  <p className="text-muted text-xs" dir="ltr">
                    {x.userEmail}
                  </p>
                </div>
                <p className="text-lg font-black" dir="ltr">
                  {formatSar(x.amount, locale)}
                </p>
              </div>
              <p className="text-muted mt-1 text-xs">
                {x.method === "paymob"
                  ? t("كارت", "Card")
                  : x.method === "manual"
                    ? t("يدوي", "Manual")
                    : t("تحويل بنكي", "Bank transfer")}
                {x.rejectReason ? ` — ${x.rejectReason}` : ""}
              </p>
              {x.status === "pending_review" && x.method === "bank_transfer" ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {x.receiptUrl ? (
                    <a
                      href={x.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="border-line min-h-11 rounded-xl border px-4 py-2.5 text-sm font-bold"
                    >
                      {t("شوف الإيصال", "View receipt")}
                    </a>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy === x.id}
                    onClick={() => act(x.id, "approve")}
                    className="bg-primary text-primary-ink min-h-11 rounded-xl px-4 text-sm font-bold disabled:opacity-50"
                  >
                    {t("اقبل وأضف الرصيد", "Approve and add")}
                  </button>
                  <input
                    value={reasons[x.id] ?? ""}
                    onChange={(e) => setReasons({ ...reasons, [x.id]: e.target.value })}
                    placeholder={t("سبب الرفض", "Reject reason")}
                    className="border-line bg-surface-2 h-11 min-w-0 flex-1 rounded-xl border px-3 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy === x.id}
                    onClick={() => act(x.id, "reject")}
                    className="min-h-11 rounded-xl border border-rose-500 px-4 text-sm font-bold text-rose-600 disabled:opacity-50 dark:text-rose-300"
                  >
                    {t("ارفض", "Reject")}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canCredit ? (
        <section className="border-line bg-surface rounded-2xl border p-5 shadow-sm">
          <h2 className="text-lg font-bold">{t("إضافة رصيد يدوي", "Add balance by hand")}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("إيميل الطالب", "Student email")}
              dir="ltr"
              className="border-line bg-surface-2 h-11 rounded-xl border px-3 text-sm"
            />
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={t("المبلغ (ريال)", "Amount (SAR)")}
              inputMode="decimal"
              dir="ltr"
              className="border-line bg-surface-2 h-11 rounded-xl border px-3 text-sm"
            />
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("السبب", "Reason")}
              className="border-line bg-surface-2 h-11 rounded-xl border px-3 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={credit}
            className="bg-primary text-primary-ink mt-3 min-h-11 rounded-xl px-5 text-sm font-bold"
          >
            {t("أضف الرصيد", "Add balance")}
          </button>
        </section>
      ) : null}
    </div>
  );
}
