import Link from "next/link";
import type { HeroProps } from "../../contracts";

export function Hero({ dict, locale, primaryHref, secondaryHref }: HeroProps) {
  const hero = dict.hero;

  const statTiles = [
    {
      title: dict.nav.universities,
      subtitle: locale === "ar" ? "تخصصات ومقررات جامعية" : "University Courses",
      href: `/${locale}/universities`,
      icon: "🎓",
      metric: locale === "ar" ? "تصفح المقررات" : "Browse",
      color: "from-purple-600 to-indigo-600",
    },
    {
      title: dict.nav.qudurat,
      subtitle: locale === "ar" ? "تأسيس وتدريب شامل" : "Qudurat Preparation",
      href: `/${locale}/tracks/qudurat`,
      icon: "⚡",
      metric: locale === "ar" ? "اختبارات ونماذج" : "Practice Tests",
      color: "from-fuchsia-600 to-pink-600",
    },
    {
      title: dict.nav.tahsili,
      subtitle: locale === "ar" ? "شرح ومراجعات مكثفة" : "Tahsili Program",
      href: `/${locale}/tracks/tahsili`,
      icon: "📚",
      metric: locale === "ar" ? "مراجعات مركزة" : "Intensive",
      color: "from-rose-600 to-orange-600",
    },
  ];

  return (
    <section className="bg-surface-2 px-4 py-6 sm:px-6 lg:ps-72 lg:pe-8">
      {/* Dashboard Welcome Banner (as in LearnX images) */}
      <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-r from-[#4a044e] via-[#581c87] to-[#701a75] p-6 text-white shadow-xl sm:p-10">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-fuchsia-200 backdrop-blur-xs">
            <span className="size-2 rounded-full bg-rose-400" />
            <span>{locale === "ar" ? "لوحة التعلم التفاعلية" : "Interactive Learning Console"}</span>
          </div>

          <h1 className="font-display text-2xl font-black tracking-tight sm:text-4xl">
            {hero.title} <span className="text-fuchsia-300">{hero.titleAccent}</span>
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-purple-100 sm:text-base">{hero.subtitle}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={primaryHref}
              className="inline-flex min-h-[44px] items-center rounded-full bg-white px-6 text-xs font-black text-[#581c87] no-underline shadow-md transition-transform hover:scale-105"
            >
              {hero.primaryCta}
            </Link>
            <Link
              href={secondaryHref}
              className="inline-flex min-h-[44px] items-center rounded-full border border-white/30 px-6 text-xs font-bold text-white no-underline backdrop-blur-xs transition-colors hover:bg-white/10"
            >
              {hero.secondaryCta}
            </Link>
          </div>
        </div>

        {/* Decorative circular gradient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-10 -bottom-10 size-64 rounded-full bg-fuchsia-500/20 blur-3xl"
        />
      </div>

      {/* 3 Stat/Track Dashboard Tiles */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statTiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="border-line bg-surface hover:border-primary group flex items-center justify-between rounded-[var(--radius-card)] border p-5 no-underline shadow-xs transition-all hover:shadow-md"
          >
            <div className="flex items-center gap-4">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-purple-50 text-xl dark:bg-purple-950/40">
                {tile.icon}
              </span>
              <div>
                <h2 className="text-ink group-hover:text-primary text-sm font-black transition-colors">{tile.title}</h2>
                <p className="text-muted text-xs">{tile.subtitle}</p>
              </div>
            </div>
            <span className="rounded-full bg-purple-100/70 px-2.5 py-1 text-[11px] font-bold text-purple-800 dark:bg-purple-900/50 dark:text-purple-300">
              {tile.metric}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
