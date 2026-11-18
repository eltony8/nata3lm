import Link from "next/link";
import type { HeroProps } from "../../contracts";

/**
 * Landing hero (owner request 2026-11-18: a professional home page for the Saudi market).
 * One promise, one main action, proof right under it. A search box for students who already know
 * their subject, trust chips, and a lesson-screen illustration with floating reward cards.
 */
export function Hero({ locale, primaryHref, secondaryHref }: HeroProps) {
  const ar = locale === "ar";
  const chips = ar
    ? ["دروس مجانية للتجربة", "تحويل بنكي أو محفظة أو تقسيط", "نقاط تتحول إلى خصم"]
    : ["Free lessons to try", "Bank transfer, wallet or installments", "Points that turn into discounts"];

  return (
    <section className="bg-deep text-deep-ink relative isolate overflow-hidden">
      {/* Soft glows and a faint grid, all from theme tokens. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(60% 70% at 85% 10%, color-mix(in srgb, var(--color-primary) 45%, transparent), transparent 70%), radial-gradient(45% 55% at 5% 95%, color-mix(in srgb, var(--color-signal) 18%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "linear-gradient(to bottom, black, transparent 85%)",
        }}
      />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-28 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pt-20 lg:pb-36">
        <div className="relative z-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-semibold backdrop-blur">
            <span className="bg-signal size-2 rounded-full" aria-hidden="true" />
            {ar ? "شرح جامعي + القدرات والتحصيلي" : "University lectures + Qudurat and Tahsili"}
          </p>

          <h1 className="font-display mt-5 text-[clamp(2.1rem,5vw,3.7rem)] leading-[1.4] font-black">
            {ar ? "افهم مادتك من أول مرة،" : "Understand your subject the first time,"}{" "}
            <span className="text-signal">{ar ? "وادخل الاختبار واثقًا" : "and walk into the exam confident"}</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">
            {ar
              ? "شرح مبسّط لكل محاضرة بالعربي، مع المصطلحات الإنجليزية كما تأتي في الاختبار، وتمارين تفاعلية واختبارات تجريبية تقيس مستواك قبل الموعد."
              : "Every lecture explained simply, with the English terms as they appear in the exam, plus interactive practice and mock tests that measure your level before the date."}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={secondaryHref}
              className="bg-signal text-deep inline-flex min-h-[52px] items-center rounded-full px-7 text-base font-black no-underline shadow-lg transition-transform hover:-translate-y-0.5"
            >
              {ar ? "ابدأ بدرس مجاني" : "Start with a free lesson"}
            </Link>
            <Link
              href={primaryHref}
              className="inline-flex min-h-[52px] items-center rounded-full border border-white/35 px-7 text-base font-bold text-white no-underline hover:bg-white/10"
            >
              {ar ? "تصفّح الجامعات" : "Browse universities"}
            </Link>
          </div>

          <form action={`/${locale}/search`} role="search" className="mt-6 max-w-xl">
            <label className="flex items-center gap-2 rounded-[var(--radius-card)] bg-white p-2 shadow-xl">
              <span className="sr-only">{ar ? "ابحث عن مادتك" : "Find your subject"}</span>
              <svg
                className="text-muted ms-2 size-5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                name="q"
                type="search"
                required
                minLength={2}
                placeholder={
                  ar ? "اسم المادة أو رمزها، مثل: تراكيب البيانات" : "Subject name or code, e.g. Data Structures"
                }
                className="text-ink placeholder:text-muted min-h-[48px] w-full bg-transparent text-base outline-none"
              />
              <button
                type="submit"
                className="bg-primary text-primary-ink min-h-[48px] shrink-0 rounded-[var(--radius-control)] px-6 text-sm font-bold"
              >
                {ar ? "ابحث" : "Search"}
              </button>
            </label>
          </form>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/85">
            {chips.map((c) => (
              <li key={c} className="flex items-center gap-2">
                <svg
                  className="text-signal size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  aria-hidden="true"
                >
                  <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {c}
              </li>
            ))}
          </ul>
        </div>

        <LessonIllustration ar={ar} />
      </div>

      {/* Soft curve into the page below. */}
      <svg
        className="text-bg absolute inset-x-0 bottom-0 h-10 w-full sm:h-14"
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 80V40c240 30 480 40 720 20S1200 0 1440 30v50Z" fill="currentColor" />
      </svg>
    </section>
  );
}

/** A lesson screen with three floating cards: reward points, a quiz score and the protected-video badge. */
function LessonIllustration({ ar }: { ar: boolean }) {
  const card =
    "text-deep absolute flex items-center gap-2 rounded-[var(--radius-control)] bg-white px-3 py-2 text-sm font-bold shadow-xl";
  return (
    <div className="relative mx-auto hidden w-full max-w-md lg:block" aria-hidden="true">
      <svg viewBox="0 0 420 300" className="w-full drop-shadow-2xl">
        <rect x="30" y="20" width="360" height="220" rx="14" className="fill-white" />
        <rect x="46" y="36" width="328" height="150" rx="8" className="fill-primary" />
        <circle cx="210" cy="111" r="26" className="fill-white" opacity=".95" />
        <path d="M202 98v26l22-13z" className="fill-primary" />
        <rect x="46" y="200" width="328" height="8" rx="4" className="fill-line" />
        <rect x="46" y="200" width="196" height="8" rx="4" className="fill-signal" />
        <rect x="46" y="218" width="120" height="8" rx="4" className="fill-line-strong" />
        <path d="M10 240h400l-24 26H34z" className="fill-line-strong" />
      </svg>
      <p className={`${card} end-0 -top-4`}>
        <span className="bg-signal grid size-7 place-items-center rounded-full text-xs">★</span>
        {ar ? "+25 نقطة" : "+25 points"}
      </p>
      <p className={`${card} end-6 -bottom-3`}>
        <span className="bg-primary-soft text-primary grid size-7 place-items-center rounded-full text-xs">✓</span>
        {ar ? "اختبار الوحدة: 9 / 10" : "Unit quiz: 9 / 10"}
      </p>
      <p className={`${card} start-0 top-24`}>
        <span className="bg-primary-soft text-primary grid size-7 place-items-center rounded-full text-xs">▶</span>
        {ar ? "فيديو محمي" : "Protected video"}
      </p>
    </div>
  );
}
