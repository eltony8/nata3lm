"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { redeemPointsAction } from "@/server/modules/loyalty/controller/loyalty.controller";

/** Convert points to checkout credit. Whole SAR only; shows the credit before confirming. */
export function RedeemForm({
  locale,
  balance,
  pointsPerSar,
  minRedeem,
}: {
  locale: string;
  balance: number;
  pointsPerSar: number;
  minRedeem: number;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const max = Math.floor(balance / pointsPerSar) * pointsPerSar;
  const [points, setPoints] = useState(max >= minRedeem ? max : minRedeem);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sar = Math.floor(points / pointsPerSar);
  const can = balance >= minRedeem;

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const res = await redeemPointsAction(points);
        setBusy(false);
        if (res.ok) {
          setMsg({
            ok: true,
            text: ar
              ? `تمام! اتضاف ${res.data.creditHalalas / 100} ريال رصيد هيتخصم أوتوماتيك في أول شراء.`
              : `Done! ${res.data.creditHalalas / 100} SAR credit added; it's used automatically at checkout.`,
          });
          router.refresh();
        } else
          setMsg({
            ok: false,
            text:
              res.error === "loyalty.too_few_points"
                ? ar
                  ? `أقل استبدال ${minRedeem} نقطة.`
                  : `Minimum is ${minRedeem} points.`
                : res.error === "loyalty.not_enough_points"
                  ? ar
                    ? "نقاطك مش كفاية."
                    : "Not enough points."
                  : ar
                    ? "حصلت مشكلة، جرّب تاني."
                    : "Something went wrong.",
          });
      }}
    >
      <label className="text-ink text-sm font-bold">
        {ar ? "عدد النقاط" : "Points"}
        <input
          type="number"
          min={minRedeem}
          max={Math.max(minRedeem, max)}
          step={pointsPerSar}
          value={points}
          disabled={!can}
          onChange={(e) => setPoints(Number(e.target.value))}
          className="border-line bg-surface text-ink mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-base tabular-nums"
        />
      </label>
      <p className="text-muted text-sm">
        {ar ? "هتاخد" : "You get"}:{" "}
        <b className="text-ink tabular-nums">
          {sar} {ar ? "ريال رصيد" : "SAR credit"}
        </b>
      </p>
      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {msg.text}
        </p>
      )}
      <button
        type="submit"
        disabled={!can || busy || sar < 1}
        className="bg-primary text-primary-ink min-h-[48px] rounded-[var(--radius-control)] px-5 text-sm font-black disabled:opacity-50"
      >
        {ar ? "استبدل النقاط برصيد" : "Convert to credit"}
      </button>
      {!can && (
        <p className="text-muted text-xs">
          {ar ? `تقدر تستبدل لما توصل ${minRedeem} نقطة.` : `You can convert from ${minRedeem} points.`}
        </p>
      )}
    </form>
  );
}
