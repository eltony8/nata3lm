import Link from "next/link";
import { AmbientVideo } from "@/components/site/AmbientVideo";
import { loadHomeSettings } from "@/server/modules/settings/controller/site.queries";
import type { HeroProps } from "../../contracts";

/**
 * A deep green rounded panel on the mint page: the promise and a subject search on one side, and
 * on the other a lime half circle carrying a lesson card. No stock photo, so no fake student.
 */
export async function Hero({ locale, primaryHref, secondaryHref }: HeroProps) {
  const ar = locale === "ar";
  const h = await loadHomeSettings();
  if (!h.showHero) return null;

  const badge =
    (ar ? h.heroBadgeAr : h.heroBadgeEn) ||
    (ar ? "شرح جامعي + القدرات والتحصيلي" : "University lectures + Qudurat and Tahsili");
  const title =
    (ar ? h.heroTitleAr : h.heroTitleEn) ||
    (ar
      ? "افهم مادتك من أول مرة، وادخل الاختبار واثقًا"
      : "Understand your subject the first time, and walk into the exam confident");
  const subtitle =
    (ar ? h.heroSubtitleAr : h.heroSubtitleEn) ||
    (ar
      ? "شرح مبسّط لكل محاضرة، وتمارين تفاعلية واختبارات تجريبية تقيس مستواك قبل الموعد."
      : "Every lecture explained simply, with interactive practice and mock tests that measure your level before the date.");
  const primaryBtn =
    (ar ? h.heroPrimaryBtnAr : h.heroPrimaryBtnEn) || (ar ? "ابدأ بدرس مجاني" : "Start with a free lesson");
  const secondaryBtn =
    (ar ? h.heroSecondaryBtnAr : h.heroSecondaryBtnEn) || (ar ? "تصفّح الجامعات" : "Browse universities");

  return (
    <section className="bg-surface-2 px-4 pt-2 pb-12 sm:px-6 lg:px-8 lg:pb-16">
      <div className="bg-deep text-deep-ink relative mx-auto grid max-w-[76rem] items-center gap-8 overflow-hidden rounded-[var(--radius-card)] px-6 py-10 sm:px-10 lg:grid-cols-[1.15fr_1fr] lg:px-16 lg:py-20">
        <div className="relative z-10">
          <p className="waha-in text-signal text-sm font-bold">{badge}</p>
          <h1 className="waha-in waha-d1 font-display mt-4 text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.35] font-black">
            {title}
          </h1>
          <p className="waha-in waha-d2 mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{subtitle}</p>

          <form action={`/${locale}/search`} role="search" className="waha-in waha-d3 mt-7 max-w-xl">
            <label className="bg-surface-2 flex items-center overflow-hidden rounded-[var(--radius-control)]">
              <span className="sr-only">{ar ? "ابحث عن مادتك" : "Find your subject"}</span>
              <svg
                className="text-muted ms-3 size-5 shrink-0"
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
                placeholder={ar ? "ابحث عن مادتك" : "Find your subject"}
                className="text-ink placeholder:text-muted min-h-[52px] w-full min-w-0 bg-transparent px-3 text-base outline-none"
              />
              <button type="submit" className="bg-surface text-ink min-h-[52px] shrink-0 px-6 text-sm font-bold">
                {ar ? "ابحث" : "Search"}
              </button>
            </label>
          </form>

          <div className="waha-in waha-d4 mt-5 flex flex-wrap gap-3">
            <Link
              href={secondaryHref}
              className="shine bg-signal text-deep inline-flex min-h-12 items-center rounded-[var(--radius-control)] px-6 font-black no-underline"
            >
              {primaryBtn}
            </Link>
            <Link
              href={primaryHref}
              className="inline-flex min-h-12 items-center rounded-[var(--radius-control)] border border-white/40 px-6 font-bold text-white no-underline hover:bg-white/10"
            >
              {secondaryBtn}
            </Link>
          </div>
        </div>

        <HeroArt ar={ar} />
      </div>
    </section>
  );
}

function HeroArt({ ar }: { ar: boolean }) {
  return (
    <div className="waha-pop relative mx-auto h-64 w-full max-w-sm sm:h-80 lg:h-96" aria-hidden="true">
      <span className="waha-float absolute start-6 top-4 size-10 rounded-es-full bg-[var(--waha-sage)] sm:size-12" />
      <span className="waha-float-slow bg-primary absolute end-0 top-0 h-12 w-20 rounded-t-full sm:h-14 sm:w-24" />
      <span className="bg-signal absolute inset-x-0 bottom-0 h-1/2 rounded-b-full" />
      <div className="waha-card-float bg-surface text-ink absolute inset-x-8 top-[12%] rounded-[var(--radius-card)] p-4 shadow-2xl sm:inset-x-12">
        <div className="bg-deep relative grid h-24 place-items-center overflow-hidden rounded-[var(--radius-control)] sm:h-32">
          <AmbientVideo
            src="/media/typing-code.mp4"
            poster="/media/typing-code.webp"
            className="absolute inset-0 size-full object-cover"
          />
          <span className="waha-pulse bg-signal relative grid size-10 place-items-center rounded-full">
            <svg className="text-deep size-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4v16l13-8z" />
            </svg>
          </span>
        </div>
        <p className="mt-3 text-sm font-bold">{ar ? "الدرس 7 من 12" : "Lesson 7 of 12"}</p>
        <div className="bg-surface-2 mt-2 h-2 overflow-hidden rounded-full">
          <div className="waha-progress bg-primary h-full w-[58%] rounded-full" />
        </div>
      </div>
    </div>
  );
}
