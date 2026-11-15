"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { recordPayoutAction } from "@/server/modules/commerce/controller/commerce.controller";

/** Records money sent to a teacher/marketer (super admin). Amount in SAR, stored as halalas. */
export function PayoutForm({ locale, userId, owed }: { locale: Locale; userId: string; owed: number }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open)
    return (
      <button
        type="button"
        disabled={owed <= 0}
        onClick={() => setOpen(true)}
        className="text-primary text-xs font-bold disabled:opacity-40"
      >
        {ar ? "سجّل دفعة" : "Record payout"}
      </button>
    );
  const input =
    "border-line bg-surface text-ink min-h-[40px] w-full rounded-[var(--radius-control)] border px-2 text-sm";
  return (
    <form
      className="flex min-w-[200px] flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        const res = await recordPayoutAction({
          beneficiaryId: userId,
          amount: Math.round(Number(f.get("amount")) * 100),
          method: String(f.get("method")),
          reference: String(f.get("reference")),
        });
        setBusy(false);
        if (!res.ok)
          return setError(
            ar
              ? "ماتسجلتش: راجع المبلغ (مايزيدش عن المستحق) والبيانات."
              : "Not saved: check the amount (≤ owed) and fields.",
          );
        setOpen(false);
        router.refresh();
      }}
    >
      <label className="text-xs font-bold">
        {ar ? "المبلغ (ريال)" : "Amount (SAR)"}
        <input
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          max={owed / 100}
          defaultValue={owed / 100}
          required
          className={input}
        />
      </label>
      <label className="text-xs font-bold">
        {ar ? "الطريقة" : "Method"}
        <input
          name="method"
          required
          minLength={2}
          defaultValue={ar ? "تحويل بنكي" : "Bank transfer"}
          className={input}
        />
      </label>
      <label className="text-xs font-bold">
        {ar ? "رقم العملية" : "Reference"}
        <input name="reference" required minLength={2} className={input} dir="ltr" />
      </label>
      {error && (
        <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="bg-primary text-primary-ink min-h-[36px] rounded-[var(--radius-control)] px-3 text-xs font-bold"
        >
          {ar ? "سجّل" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="border-line min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs"
        >
          {ar ? "إلغاء" : "Cancel"}
        </button>
      </div>
    </form>
  );
}
