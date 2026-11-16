import Link from "next/link";
import type { HeroProps } from "../../contracts";

/**
 * Navy band with the one thing a student came for: find my subject. A search box, quick links
 * to the three ways in (university, Qudurat, Tahsili), and a lesson-screen illustration.
 */
export function Hero({ dict, locale, secondaryHref }: HeroProps) {
  const ar = locale === "ar";
  // The three ways in (university, Qudurat, Tahsili) are the row right under the hero.
  const quick = [
    { href: `/${locale}/courses`, label: ar ? "كل المواد" : "All subjects" },
    { href: secondaryHref, label: ar ? "مواد فيها دروس مجانية" : "Subjects with free lessons" },
  ];

  return (
    <section className="bg-deep text-deep-ink relative overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-16 lg:pb-28">
        <div className="relative z-10">
          <h1 className="font-display text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.25] font-black">
            {dict.hero.title} {dict.hero.titleAccent}
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/80">{dict.hero.subtitle}</p>

          <form action={`/${locale}/search`} role="search" className="mt-8 max-w-xl">
            <label className="flex items-center gap-2 rounded-[var(--radius-card)] bg-white p-2 shadow-lg">
              <span className="sr-only">{ar ? "دوّر على مادتك" : "Find your subject"}</span>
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
                  ar ? "اسم المادة أو كودها… مثلًا تراكيب البيانات" : "Subject name or code… e.g. Data Structures"
                }
                className="text-ink placeholder:text-muted min-h-[48px] w-full bg-transparent text-base outline-none"
              />
              <button
                type="submit"
                className="bg-primary text-primary-ink min-h-[48px] shrink-0 rounded-[var(--radius-control)] px-6 text-sm font-bold"
              >
                {ar ? "دوّر" : "Search"}
              </button>
            </label>
          </form>

          <ul className="mt-5 flex flex-wrap gap-2" aria-label={ar ? "ابدأ من هنا" : "Start here"}>
            {quick.map((q) => (
              <li key={q.href}>
                <Link
                  href={q.href}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-white/25 px-4 text-sm font-semibold text-white no-underline hover:bg-white/10"
                >
                  {q.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <LessonIllustration ar={ar} />
      </div>

      {/* Soft white curve into the page below. */}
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

/** A lesson screen on a laptop: video, a progress bar and a sticky note. Pure SVG, theme-colored. */
function LessonIllustration({ ar }: { ar: boolean }) {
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
        <g transform="rotate(-8 330 70)">
          <rect x="290" y="30" width="96" height="86" rx="6" className="fill-signal" />
          <rect x="302" y="48" width="60" height="6" rx="3" className="fill-deep" opacity=".55" />
          <rect x="302" y="62" width="72" height="6" rx="3" className="fill-deep" opacity=".55" />
          <rect x="302" y="76" width="48" height="6" rx="3" className="fill-deep" opacity=".55" />
        </g>
      </svg>
      <p className="text-deep absolute start-6 -bottom-2 rounded-[var(--radius-control)] bg-white px-3 py-2 text-sm font-bold shadow-lg">
        {ar ? "✓ خلّصت 7 من 12 درس" : "✓ 7 of 12 lessons done"}
      </p>
    </div>
  );
}
