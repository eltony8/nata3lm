import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@shared/i18n";
import { getDictionary } from "@/i18n/dictionaries";
import { requireUser } from "@/server/auth/session";
import { canEnterAdmin } from "@/server/common/permissions";
import { loadOnboarding } from "@/server/modules/users/controller/account.queries";
import { loadMyLearning } from "@/server/modules/engagement/controller/engagement.queries";
import { loadMyRewards } from "@/server/modules/loyalty/controller/loyalty.queries";

const TIER_AR: Record<string, string> = { bronze: "برونزي", silver: "فضي", gold: "ذهبي", platinum: "بلاتيني" };

/** Student home: continue where you left off, points and level, and what to do next. */
export default async function StudentHomePage({ params }: PageProps<"/[locale]/app">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";

  const user = await requireUser(locale, `/${locale}/app`);
  if (canEnterAdmin(user)) redirect(`/${locale}/admin`);
  const [dict, { profile }, learning, rewards] = await Promise.all([
    getDictionary(locale),
    loadOnboarding(user),
    loadMyLearning(user),
    loadMyRewards(user),
  ]);
  const n = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");
  const continueItem = learning.find((c) => !c.locked && c.continueLesson);
  const toNext = rewards.nextAt ? Math.max(0, rewards.nextAt - rewards.lifetime) : 0;

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">
        {dict.app.welcome.replace("{name}", user.name)}
      </h1>

      {!profile && (
        <div className="border-line bg-surface flex flex-col items-start justify-between gap-4 rounded-[var(--radius-card)] border p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-ink text-lg font-bold">{dict.app.home.completeProfileTitle}</h2>
            <p className="text-muted text-sm">{dict.app.home.completeProfileDesc}</p>
          </div>
          <Link
            href={`/${locale}/app/onboarding`}
            className="bg-primary text-primary-ink inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
          >
            {dict.app.home.completeProfileCta}
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* Continue learning */}
        <section className="bg-deep text-deep-ink rounded-[var(--radius-card)] p-6" aria-labelledby="continue-title">
          <h2 id="continue-title" className="text-sm font-semibold text-white/70">
            {ar ? "كمّل من مكان ما وقفت" : "Continue where you left off"}
          </h2>
          {continueItem?.continueLesson ? (
            <>
              <p className="font-display mt-2 text-xl font-bold">{ar ? continueItem.titleAr : continueItem.titleEn}</p>
              <p className="mt-1 text-white/80">
                {ar ? continueItem.continueLesson.titleAr : continueItem.continueLesson.titleEn}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
                  <div className="bg-signal h-full" style={{ width: `${continueItem.percent}%` }} />
                </div>
                <span className="text-sm font-semibold">{n.format(continueItem.percent)}%</span>
              </div>
              <Link
                href={`/${locale}/learn/${continueItem.slug}/${continueItem.continueLesson.slug}`}
                className="bg-signal text-ink mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
              >
                {ar ? "كمّل الدرس" : "Continue lesson"}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-2 text-white/85">
                {ar
                  ? "لسه ما بدأتش أي مادة. ابدأ بدرس مجاني."
                  : "You haven't started a subject yet. Try a free lesson."}
              </p>
              <Link
                href={`/${locale}/courses?free=1`}
                className="bg-signal text-ink mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-5 text-sm font-bold no-underline"
              >
                {ar ? "اختار مادة" : "Pick a subject"}
              </Link>
            </>
          )}
        </section>

        {/* Points */}
        <section
          className="border-line bg-surface rounded-[var(--radius-card)] border p-6"
          aria-labelledby="points-title"
        >
          <h2 id="points-title" className="text-muted text-sm font-semibold">
            {ar ? "نقاطك" : "Your points"}
          </h2>
          <p className="font-display text-ink mt-2 text-3xl font-black">{n.format(rewards.balance)}</p>
          <p className="text-muted text-sm">
            {ar ? `المستوى ${TIER_AR[rewards.tier] ?? rewards.tier}` : `Level ${rewards.tier}`}
            {rewards.next &&
              toNext > 0 &&
              (ar ? ` · فاضل ${n.format(toNext)} نقطة للمستوى الجاي` : ` · ${n.format(toNext)} to the next level`)}
          </p>
          {rewards.streak > 1 && (
            <p className="text-signal-ink mt-2 text-sm font-semibold">
              {ar ? `🔥 ${n.format(rewards.streak)} أيام ورا بعض` : `🔥 ${n.format(rewards.streak)}-day streak`}
            </p>
          )}
          <Link href={`/${locale}/app/rewards`} className="text-primary mt-4 inline-block text-sm font-bold">
            {ar ? "استبدل نقاطك" : "Redeem your points"}
          </Link>
        </section>
      </div>

      {/* My subjects */}
      <section aria-labelledby="mine-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 id="mine-title" className="font-display text-ink text-lg font-bold">
            {ar ? "موادي" : "My subjects"}
          </h2>
          {learning.length > 0 && (
            <Link href={`/${locale}/app/learning`} className="text-primary text-sm font-bold">
              {ar ? "الكل" : "All"}
            </Link>
          )}
        </div>
        {learning.length === 0 ? (
          <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-6 text-sm">
            {ar ? "لما تشترك في مادة هتلاقيها هنا." : "Subjects you join show up here."}{" "}
            <Link href={`/${locale}/courses`} className="text-primary font-bold">
              {ar ? "تصفح المواد" : "Browse subjects"}
            </Link>
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {learning.slice(0, 6).map((c) => (
              <li key={c.id}>
                <Link
                  href={`/${locale}/courses/${c.slug}`}
                  className="border-line bg-surface hover:border-primary flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 no-underline"
                >
                  <span className="text-ink font-bold">{ar ? c.titleAr : c.titleEn}</span>
                  <span className="text-muted text-sm">
                    {c.locked
                      ? ar
                        ? "مقفولة: فيه قسط متأخر"
                        : "Locked: an installment is overdue"
                      : ar
                        ? `${n.format(c.completedLessons)} من ${n.format(c.totalLessons)} درس`
                        : `${n.format(c.completedLessons)} of ${n.format(c.totalLessons)} lessons`}
                  </span>
                  <span className="bg-surface-2 h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                    <span className="bg-primary block h-full" style={{ width: `${c.percent}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
