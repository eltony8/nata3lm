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
    },
    {
      title: dict.nav.qudurat,
      subtitle: locale === "ar" ? "تأسيس وتدريب شامل" : "Qudurat Preparation",
      href: `/${locale}/tracks/qudurat`,
      icon: "⚡",
      metric: locale === "ar" ? "اختبارات ونماذج" : "Practice Tests",
    },
    {
      title: dict.nav.tahsili,
      subtitle: locale === "ar" ? "شرح ومراجعات مكثفة" : "Tahsili Program",
      href: `/${locale}/tracks/tahsili`,
      icon: "📚",
      metric: locale === "ar" ? "مراجعات مركزة" : "Intensive",
    },
  ];

  return (
    <section className="px-4 py-6 sm:px-6 lg:px-8">
      {/* LearnX Welcome Purple Banner Card */}
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#4A105E] via-[#6B1D8B] to-[#7C22A0] p-6 text-white shadow-xl sm:p-10">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-purple-200 backdrop-blur-xs">
            <span className="size-2 rounded-full bg-emerald-400" />
            <span>{locale === "ar" ? "منصة نتعلم التعليمية" : "Nata3lm Smart Learning"}</span>
          </div>

          <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-4xl">
            {hero.title} <span className="text-amber-300">{hero.titleAccent}</span>
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-purple-100 sm:text-base">{hero.subtitle}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={primaryHref}
              className="rounded-full bg-white px-6 py-3 text-xs font-black text-purple-900 no-underline shadow-md transition-all hover:bg-purple-50 hover:shadow-lg"
            >
              {hero.primaryCta}
            </Link>
            <Link
              href={secondaryHref}
              className="rounded-full border border-white/30 bg-white/10 px-6 py-3 text-xs font-bold text-white no-underline backdrop-blur-xs transition-colors hover:bg-white/20"
            >
              {hero.secondaryCta}
            </Link>
          </div>
        </div>

        {/* Ambient decorative glowing rings */}
        <div className="pointer-events-none absolute -end-12 -bottom-12 size-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="pointer-events-none absolute end-24 -top-12 size-48 rounded-full bg-purple-400/20 blur-2xl" />
      </div>

      {/* Quick Access Tiles matching LearnX card style */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statTiles.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="flex items-center justify-between rounded-[20px] border border-purple-100 bg-white p-5 text-purple-950 no-underline shadow-xs transition-all hover:border-purple-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-purple-50 text-xl">
                {tile.icon}
              </span>
              <div>
                <span className="font-display block text-sm font-bold text-purple-950">{tile.title}</span>
                <span className="block text-xs text-purple-400">{tile.subtitle}</span>
              </div>
            </div>
            <span className="rounded-full bg-purple-100/70 px-3 py-1 text-[11px] font-bold text-purple-900">
              {tile.metric}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
