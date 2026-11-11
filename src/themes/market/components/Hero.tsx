import Link from "next/link";
import type { HeroProps } from "../../contracts";

export function Hero({ dict, locale, primaryHref, secondaryHref }: HeroProps) {
  const { hero } = dict;

  return (
    <section className="border-line bg-surface-2 border-b py-8 sm:py-12 md:py-14">
      <div className="mx-auto flex max-w-[1300px] flex-col items-center px-4 text-center sm:px-6">
        {/* Marketplace Tag */}
        <span className="bg-primary-soft text-primary mb-3.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide">
          <span className="size-2 rounded-full bg-[var(--color-primary)]" />
          {locale === "ar"
            ? "أكبر متجر للمقررات الجامعية واختبارات قياس"
            : "Dense Marketplace for University & Standardized Prep"}
        </span>

        {/* Headline */}
        <h1 className="font-display text-ink text-3xl font-extrabold tracking-tight text-balance sm:text-4xl md:text-5xl">
          {hero.title} <span className="text-primary">{hero.titleAccent}</span>
        </h1>

        {/* Subtitle */}
        <p className="text-muted mt-3 max-w-2xl text-base leading-relaxed sm:text-lg">{hero.subtitle}</p>

        {/* Search Bar in Hero */}
        <form
          action={`/${locale}/search`}
          method="get"
          className="border-line bg-surface focus-within:border-primary mt-6 flex w-full max-w-2xl items-center rounded-[var(--radius-control)] border p-1.5 shadow-sm"
        >
          <div className="text-muted flex size-10 shrink-0 items-center justify-center">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <input
            type="search"
            name="q"
            placeholder={dict.catalog.searchPlaceholder}
            aria-label={dict.nav.search}
            suppressHydrationWarning
            className="text-ink placeholder:text-muted h-10 w-full border-none bg-transparent px-2 text-sm focus:outline-hidden"
          />
          <button
            type="submit"
            className="bg-primary text-primary-ink min-h-[44px] shrink-0 rounded-[var(--radius-control)] px-5 text-xs font-bold transition-opacity hover:opacity-90"
          >
            {dict.catalog.searchButton}
          </button>
        </form>

        {/* 3 Track Shortcuts as Pills */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="text-muted me-1 text-xs font-bold">
            {locale === "ar" ? "الفئات الأكثر طلبًا:" : "Popular categories:"}
          </span>
          <Link
            href={`/${locale}/universities`}
            className="border-line bg-surface hover:border-primary hover:text-primary text-ink inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold no-underline shadow-2xs transition-colors"
          >
            🎓 {locale === "ar" ? "جامعات المملكة" : "Universities"}
          </Link>
          <Link
            href={`/${locale}/tracks/qudurat`}
            className="border-line bg-surface hover:border-primary hover:text-primary text-ink inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold no-underline shadow-2xs transition-colors"
          >
            📊 {locale === "ar" ? "القدرات العامة" : "Qudurat"}
          </Link>
          <Link
            href={`/${locale}/tracks/tahsili`}
            className="border-line bg-surface hover:border-primary hover:text-primary text-ink inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-semibold no-underline shadow-2xs transition-colors"
          >
            🔬 {locale === "ar" ? "التحصيلي العلمي" : "Tahsili"}
          </Link>
          <Link
            href={primaryHref}
            className="bg-primary text-primary-ink inline-flex min-h-[38px] items-center rounded-full px-4 text-xs font-bold no-underline shadow-2xs transition-opacity hover:opacity-90"
          >
            {hero.primaryCta}
          </Link>
          <Link
            href={secondaryHref}
            className="border-line bg-surface hover:bg-surface-2 text-ink inline-flex min-h-[38px] items-center rounded-full border px-4 text-xs font-bold no-underline transition-colors"
          >
            {hero.secondaryCta}
          </Link>
        </div>
      </div>
    </section>
  );
}
