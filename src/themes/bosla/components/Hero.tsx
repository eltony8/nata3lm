import Link from "next/link";
import type { HeroProps } from "../../contracts";

export function Hero({ dict, primaryHref, secondaryHref }: HeroProps) {
  const { hero } = dict;
  return (
    <section
      className="border-line bg-surface border-b bg-[length:32px_32px]"
      style={{
        backgroundImage:
          "linear-gradient(var(--color-grid) 1px, transparent 1px), linear-gradient(90deg, var(--color-grid) 1px, transparent 1px)",
      }}
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-4 py-14 sm:px-6 md:py-16">
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
          <h1 className="font-display text-[clamp(32px,4.6vw,54px)] leading-[1.35] font-extrabold text-balance">
            {hero.title}
            <br />
            <span className="text-primary">{hero.titleAccent}</span>
          </h1>
          <p className="text-muted max-w-[540px] text-lg leading-[1.9]">{hero.subtitle}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={primaryHref}
              className="bg-primary text-primary-ink inline-flex min-h-13 items-center rounded-[var(--radius-control)] px-6 font-bold no-underline"
            >
              {hero.primaryCta}
            </Link>
            <Link
              href={secondaryHref}
              className="border-line-strong bg-surface text-ink inline-flex min-h-13 items-center rounded-[var(--radius-control)] border px-5 no-underline"
            >
              {hero.secondaryCta}
            </Link>
          </div>
        </div>

        <figure className="border-line bg-surface m-0 min-w-0 flex-[1_1_380px] rounded-[var(--radius-card)] border p-5 shadow-[0_24px_48px_-32px_rgba(16,24,40,0.35)]">
          <figcaption className="mb-4">
            <span className="text-muted block text-sm">{hero.pathExample}</span>
            <span className="font-display text-lg font-bold">{hero.pathTitle}</span>
          </figcaption>
          <ol className="flex flex-col">
            {hero.steps.map((step, i) => {
              const done = i < hero.steps.findIndex((s) => s.current);
              const last = i === hero.steps.length - 1;
              return (
                <li key={step.title} className="flex items-start gap-3.5">
                  <div className="flex flex-col items-center" aria-hidden="true">
                    {done ? (
                      <span className="bg-primary flex h-6.5 w-6.5 items-center justify-center rounded-full">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M5 12l5 5 9-10"
                            stroke="var(--color-primary-ink)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    ) : step.current ? (
                      <span className="border-signal bg-surface h-6.5 w-6.5 rounded-full border-[3px] shadow-[0_0_0_6px_color-mix(in_srgb,var(--color-signal)_20%,transparent)]" />
                    ) : (
                      <span className="border-line-strong bg-surface h-6.5 w-6.5 rounded-full border-2" />
                    )}
                    {!last && <span className={`h-8 w-0.5 ${done ? "bg-primary" : "bg-line"}`} />}
                  </div>
                  <div className="pt-0.5">
                    <strong className="block">{step.title}</strong>
                    <span className={step.current ? "text-signal-ink text-sm font-medium" : "text-muted text-sm"}>
                      {step.current ? `${hero.youAreHere} · ${step.note}` : step.note}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </figure>
      </div>
    </section>
  );
}
