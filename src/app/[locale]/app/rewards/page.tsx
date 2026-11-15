import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadLeaderboard, loadMyRewards } from "@/server/modules/loyalty/controller/loyalty.queries";
import { RedeemForm } from "@/components/loyalty/RedeemForm";
import { formatDateTime } from "@/components/assessment/format";

export const instant = false;

type Props = { params: Promise<{ locale: string }> };

export default async function RewardsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface-2 h-64 animate-pulse rounded-[var(--radius-card)]" />}>
      <Content locale={locale} />
    </Suspense>
  );
}

const TIERS = {
  bronze: { ar: "برونزي", en: "Bronze", icon: "🥉", ring: "from-amber-700 to-amber-500" },
  silver: { ar: "فضي", en: "Silver", icon: "🥈", ring: "from-slate-400 to-slate-200" },
  gold: { ar: "ذهبي", en: "Gold", icon: "🥇", ring: "from-yellow-500 to-amber-300" },
  platinum: { ar: "بلاتيني", en: "Platinum", icon: "💎", ring: "from-cyan-500 to-violet-500" },
} as const;

const REASONS: Record<string, [string, string]> = {
  lesson_completed: ["خلّصت درس", "Lesson completed"],
  quiz_passed: ["نجحت في اختبار", "Passed a quiz"],
  purchase: ["اشتراك", "Purchase"],
  referral_signup: ["صاحبك اشترك بكودك", "Friend joined with your code"],
  profile_completed: ["كمّلت بياناتك", "Profile completed"],
  daily_streak: ["مذاكرة النهارده", "Studied today"],
  redeemed: ["استبدال برصيد", "Converted to credit"],
  admin_adjustment: ["من الإدارة", "From the admins"],
  expired: ["انتهت", "Expired"],
};

async function Content({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const user = await requireUser(locale, `/${locale}/app/rewards`);
  const [r, top] = await Promise.all([loadMyRewards(user), loadLeaderboard(10)]);
  const t = TIERS[r.tier];
  const n = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");
  const prevAt =
    r.tier === "bronze" ? 0 : r.tier === "silver" ? r.tiers[0] : r.tier === "gold" ? r.tiers[1] : r.tiers[2];
  const progress = r.nextAt ? Math.round(((r.lifetime - prevAt) * 100) / (r.nextAt - prevAt)) : 100;

  if (!r.enabled)
    return (
      <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-8 text-center">
        {ar ? "برنامج النقاط متوقف حاليًا." : "The rewards program is paused."}
      </p>
    );

  const rules: [string, number, string][] = [
    [ar ? "تخلّص درس" : "Finish a lesson", r.rules.lessonCompleted, "📘"],
    [ar ? "تنجح في كويز أو امتحان" : "Pass a quiz or exam", r.rules.quizPassed, "✅"],
    [ar ? "تذاكر يوم (مرة في اليوم)" : "Study today (once a day)", r.rules.dailyStreak, "🔥"],
    [ar ? "كل ريال تدفعه" : "Every SAR you pay", r.rules.perSar, "💳"],
    [ar ? "صاحبك يشترك بكودك" : "A friend joins with your code", r.rules.referralSignup, "🤝"],
    [ar ? "تكمّل بياناتك" : "Complete your profile", r.rules.profileCompleted, "🎓"],
  ];

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <h1 className="font-display text-ink text-2xl font-black">{ar ? "نقاطي ومكافآتي" : "My rewards"}</h1>

      {/* Hero: balance, tier, progress */}
      <section className="from-primary relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br to-fuchsia-700 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-sm font-bold opacity-80">{ar ? "رصيد نقاطك" : "Your points"}</p>
            <p className="mt-1 text-5xl font-black tabular-nums" data-testid="points-balance">
              {n.format(r.balance)}
            </p>
            <p className="mt-1 text-sm opacity-90">
              ≈ {n.format(r.creditValueHalalas / 100)} {ar ? "ريال رصيد" : "SAR credit"}
            </p>
          </div>
          <div className="text-center">
            <div
              className={`mx-auto grid size-20 place-items-center rounded-full bg-gradient-to-br ${t.ring} text-4xl shadow-inner`}
            >
              <span aria-hidden="true">{t.icon}</span>
            </div>
            <p className="mt-2 font-black">{ar ? `مستوى ${t.ar}` : `${t.en} tier`}</p>
          </div>
        </div>
        <div className="mt-6">
          <div className="mb-1 flex justify-between text-xs font-bold opacity-90">
            <span>
              {ar ? "مجموع نقاطك" : "Lifetime"}: {n.format(r.lifetime)}
            </span>
            {r.next && r.nextAt ? (
              <span>
                {ar
                  ? `فاضل ${n.format(r.nextAt - r.lifetime)} للمستوى ${TIERS[r.next].ar}`
                  : `${n.format(r.nextAt - r.lifetime)} to ${TIERS[r.next].en}`}
              </span>
            ) : (
              <span>{ar ? "أعلى مستوى 💎" : "Top tier 💎"}</span>
            )}
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-white/25"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={ar ? "التقدم للمستوى اللي بعده" : "Progress to the next tier"}
          >
            <div
              className="h-full rounded-full bg-white"
              style={{ width: `${Math.min(100, Math.max(2, progress))}%` }}
            />
          </div>
        </div>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-bold">
          🔥 {ar ? `${r.streak} يوم ورا بعض` : `${r.streak}-day streak`}
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5 lg:col-span-2">
          <h2 className="text-ink mb-3 text-base font-black">{ar ? "تكسب نقاط إزاي" : "How to earn"}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {rules
              .filter(([, pts]) => pts > 0)
              .map(([label, pts, icon]) => (
                <li
                  key={label}
                  className="bg-surface-2 flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm"
                >
                  <span className="text-ink">
                    <span aria-hidden="true">{icon}</span> {label}
                  </span>
                  <b className="text-primary whitespace-nowrap tabular-nums">+{n.format(pts)}</b>
                </li>
              ))}
          </ul>
          <p className="text-muted mt-3 text-xs">
            {ar
              ? `كل ${r.pointsPerSar} نقطة = 1 ريال رصيد بتستخدمه في أي اشتراك.`
              : `${r.pointsPerSar} points = 1 SAR credit for any subscription.`}
          </p>
        </section>

        <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5">
          <h2 className="text-ink mb-3 text-base font-black">{ar ? "استبدل نقاطك" : "Use your points"}</h2>
          <RedeemForm locale={locale} balance={r.balance} pointsPerSar={r.pointsPerSar} minRedeem={r.minRedeem} />
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5">
          <h2 className="text-ink mb-3 text-base font-black">{ar ? "آخر الحركات" : "Recent activity"}</h2>
          {r.history.length === 0 ? (
            <p className="text-muted text-sm">
              {ar ? "ذاكر أول درس واكسب أول نقاطك!" : "Finish your first lesson to earn points!"}
            </p>
          ) : (
            <ul className="divide-line divide-y">
              {r.history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="flex flex-col">
                    <span className="text-ink">{REASONS[h.reason]?.[ar ? 0 : 1] ?? h.reason}</span>
                    <span className="text-muted text-xs">
                      {formatDateTime(h.createdAt, locale)}
                      {h.note ? ` · ${h.note}` : ""}
                    </span>
                  </span>
                  <b
                    className={`tabular-nums ${h.points > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
                  >
                    <bdi>
                      {h.points > 0 ? "+" : ""}
                      {n.format(h.points)}
                    </bdi>
                  </b>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5">
          <h2 className="text-ink mb-3 text-base font-black">🏆 {ar ? "أبطال المنصة" : "Top students"}</h2>
          {top.length === 0 ? (
            <p className="text-muted text-sm">—</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {top.map((s) => (
                <li
                  key={s.userId}
                  className={`flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm ${s.userId === user.id ? "bg-primary-soft" : "bg-surface-2"}`}
                >
                  <span className="flex items-center gap-3">
                    <b className="text-muted w-6 text-center tabular-nums">
                      {s.rank <= 3 ? ["🥇", "🥈", "🥉"][s.rank - 1] : s.rank}
                    </b>
                    <span className="flex flex-col">
                      <span className="text-ink font-bold">{s.firstName}</span>
                      {(ar ? s.universityAr : s.universityEn) && (
                        <span className="text-muted text-xs">{ar ? s.universityAr : s.universityEn}</span>
                      )}
                    </span>
                  </span>
                  <b className="text-ink tabular-nums">{n.format(s.points)}</b>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
