import type { InfoPageProps } from "../../contracts";

export function InfoPage({ dict, title, intro, updated, sections, faq }: InfoPageProps) {
  return (
    <article className="flex flex-col">
      <header
        className="border-line bg-surface border-b bg-[length:32px_32px]"
        style={{
          backgroundImage:
            "linear-gradient(var(--color-grid) 1px, transparent 1px), linear-gradient(90deg, var(--color-grid) 1px, transparent 1px)",
        }}
      >
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
          <div className="flex max-w-[72ch] flex-col gap-4">
            <h1 className="font-display text-[clamp(28px,4vw,44px)] leading-[1.3] font-extrabold text-balance">
              {title}
            </h1>
            <p className="text-muted text-lg leading-[1.9]">{intro}</p>
            {updated && (
              <p className="text-muted text-sm font-medium">
                {dict.info.updated}: {updated}
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
        {/* Mobile TOC (collapsed by default) */}
        <details
          data-testid="mobile-toc"
          className="border-line bg-surface mb-8 rounded-[var(--radius-card)] border p-4 lg:hidden"
        >
          <summary className="text-ink flex min-h-[44px] cursor-pointer list-none items-center justify-between font-bold select-none [&::-webkit-details-marker]:hidden">
            <span>{dict.info.toc}</span>
            <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.21 8.27a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </summary>
          <nav aria-label={dict.info.toc} className="border-line mt-3 flex flex-col gap-1 border-t pt-3">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="text-muted hover:text-ink flex min-h-[44px] items-center py-1 transition-colors"
              >
                {section.heading}
              </a>
            ))}
            {faq && faq.length > 0 && (
              <a
                href="#faq"
                className="text-muted hover:text-ink flex min-h-[44px] items-center py-1 transition-colors"
              >
                {dict.info.faqTitle}
              </a>
            )}
          </nav>
        </details>

        <div className="lg:flex lg:items-start lg:gap-12">
          {/* Desktop sticky TOC */}
          <aside className="hidden w-64 shrink-0 lg:block">
            <nav
              aria-label={dict.info.toc}
              className="border-line bg-surface sticky top-24 rounded-[var(--radius-card)] border p-5"
            >
              <h2 className="font-display text-muted mb-4 text-xs font-bold tracking-wider uppercase">
                {dict.info.toc}
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-muted hover:text-ink hover:bg-primary-soft/50 block rounded-[var(--radius-control)] px-2.5 py-1.5 transition-colors"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
                {faq && faq.length > 0 && (
                  <li>
                    <a
                      href="#faq"
                      className="text-muted hover:text-ink hover:bg-primary-soft/50 block rounded-[var(--radius-control)] px-2.5 py-1.5 transition-colors"
                    >
                      {dict.info.faqTitle}
                    </a>
                  </li>
                )}
              </ul>
            </nav>
          </aside>

          {/* Main content */}
          <div className="flex max-w-[72ch] min-w-0 flex-1 flex-col gap-12">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="flex scroll-mt-24 flex-col gap-4">
                <h2 className="font-display text-ink text-2xl font-bold">{section.heading}</h2>
                {section.paragraphs.map((p, i) => (
                  <p key={i} className="text-muted leading-[1.9]">
                    {p}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="text-muted list-disc space-y-2 ps-6 leading-[1.9]">
                    {section.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {faq && faq.length > 0 && (
              <section id="faq" className="flex scroll-mt-24 flex-col gap-6">
                <h2 className="font-display text-ink text-2xl font-bold">{dict.info.faqTitle}</h2>
                <div className="flex flex-col gap-3">
                  {faq.map((item) => (
                    <details
                      key={item.id}
                      id={item.id}
                      className="group border-line bg-surface rounded-[var(--radius-card)] border transition-colors"
                    >
                      <summary className="text-ink hover:text-primary flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 p-4 font-bold select-none [&::-webkit-details-marker]:hidden">
                        <span>{item.question}</span>
                        <svg
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </summary>
                      <div className="border-line text-muted border-t p-4 leading-[1.9]">
                        <p>{item.answer}</p>
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
