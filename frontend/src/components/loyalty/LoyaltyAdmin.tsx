"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adjustPointsAction, saveLoyaltySettingsAction } from "@/server/modules/loyalty/controller/loyalty.controller";

type Cfg = {
  enabled: boolean;
  lessonCompleted: number;
  quizPassed: number;
  perSar: number;
  referralSignup: number;
  profileCompleted: number;
  dailyStreak: number;
  pointsPerSar: number;
  minRedeem: number;
  tiers: [number, number, number];
};

const input =
  "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm tabular-nums";
const btn =
  "bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold disabled:opacity-50";

/** Super admin: loyalty rules (earn amounts, conversion, tiers) and on/off. */
export function LoyaltySettingsForm({ locale, initial }: { locale: string; initial: Cfg }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [cfg, setCfg] = useState<Cfg>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const num = (k: keyof Omit<Cfg, "enabled" | "tiers">, label: string, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm font-bold">
      {label}
      <input
        type="number"
        min={0}
        className={input}
        value={cfg[k]}
        onChange={(e) => setCfg({ ...cfg, [k]: Number(e.target.value) })}
      />
      {hint && <span className="text-muted text-xs font-normal">{hint}</span>}
    </label>
  );
  const tier = (i: 0 | 1 | 2, label: string) => (
    <label className="flex flex-col gap-1 text-sm font-bold">
      {label}
      <input
        type="number"
        min={1}
        className={input}
        value={cfg.tiers[i]}
        onChange={(e) => {
          const t = [...cfg.tiers] as Cfg["tiers"];
          t[i] = Number(e.target.value);
          setCfg({ ...cfg, tiers: t });
        }}
      />
    </label>
  );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const res = await saveLoyaltySettingsAction(cfg);
        setBusy(false);
        setMsg(
          res.ok
            ? { ok: true, text: ar ? "اتحفظ." : "Saved." }
            : { ok: false, text: ar ? "راجع القيم." : "Check the values." },
        );
        if (res.ok) router.refresh();
      }}
    >
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
        <input
          type="checkbox"
          className="size-5"
          checked={cfg.enabled}
          onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })}
        />
        {ar ? "برنامج النقاط شغال" : "Rewards program on"}
      </label>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="text-ink mb-2 text-sm font-black">
          {ar ? "الطالب بياخد كام نقطة لما" : "Points earned for"}
        </legend>
        {num("lessonCompleted", ar ? "يخلّص درس" : "Finishing a lesson")}
        {num("quizPassed", ar ? "ينجح في اختبار" : "Passing an assessment")}
        {num("dailyStreak", ar ? "يذاكر يوم" : "Studying a day")}
        {num("perSar", ar ? "كل ريال يدفعه" : "Each SAR paid")}
        {num("referralSignup", ar ? "صاحبه يشترك بكوده" : "A referred friend's first payment")}
        {num("profileCompleted", ar ? "يكمّل بياناته" : "Completing the profile")}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="text-ink mb-2 text-sm font-black">{ar ? "الاستبدال" : "Redeeming"}</legend>
        {num(
          "pointsPerSar",
          ar ? "كام نقطة = 1 ريال" : "Points per 1 SAR",
          ar ? "مثلًا 20 = كل 100 نقطة بـ 5 ريال" : "e.g. 20 → 100 points = 5 SAR",
        )}
        {num("minRedeem", ar ? "أقل عدد نقاط للاستبدال" : "Minimum points to redeem")}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="text-ink mb-2 text-sm font-black">
          {ar ? "المستويات (مجموع النقاط)" : "Tiers (lifetime points)"}
        </legend>
        {tier(0, ar ? "🥈 فضي من" : "🥈 Silver from")}
        {tier(1, ar ? "🥇 ذهبي من" : "🥇 Gold from")}
        {tier(2, ar ? "💎 بلاتيني من" : "💎 Platinum from")}
      </fieldset>
      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btn} self-start`}>
        {ar ? "احفظ الإعدادات" : "Save settings"}
      </button>
    </form>
  );
}

/** Admin: add or remove points for a student by email, with a reason (audited). */
export function AdjustPointsForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="grid gap-3 sm:grid-cols-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setMsg(null);
        const res = await adjustPointsAction({
          email: String(f.get("email")),
          points: Number(f.get("points")),
          note: String(f.get("note")),
        });
        setBusy(false);
        if (res.ok) {
          setMsg({
            ok: true,
            text: ar ? `تمام. رصيده دلوقتي ${res.data.balance} نقطة.` : `Done. Balance now ${res.data.balance}.`,
          });
          (e.target as HTMLFormElement).reset();
          router.refresh();
        } else
          setMsg({ ok: false, text: ar ? "مش لاقي الإيميل ده أو القيم غلط." : "Email not found or invalid values." });
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-bold sm:col-span-2">
        {ar ? "إيميل الطالب" : "Student email"}
        <input name="email" type="email" required dir="ltr" className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "النقاط (+ أو −)" : "Points (+ or −)"}
        <input name="points" type="number" required className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "السبب" : "Reason"}
        <input name="note" required minLength={3} maxLength={300} className={input} />
      </label>
      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-bold sm:col-span-4 ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btn} sm:col-span-4 sm:justify-self-start`}>
        {ar ? "سجّل" : "Apply"}
      </button>
    </form>
  );
}
