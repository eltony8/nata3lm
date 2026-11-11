import type { InfoPageProps } from "../../contracts";

export function InfoPage({ dict, title, intro, updated, sections, faq }: InfoPageProps) {
  return (
    <article className="flex flex-col lg:ps-72 lg:pe-8">
      {/* Header banner */}
      <header className="border-line bg-surface-2 border-b py-8 sm:py-10">
        <div className="flex max-w-[72ch] flex-col gap-2.5">
          <h1 className="font-display text-ink text-2xl font-black text-balance sm:text-3xl md:text-4xl">{title}</h1>
          <p className="text-muted text-sm leading-relaxed sm:text-base">{intro}</p>
          {updated && (
            <p className="text-muted text-xs font-semibold">
              {dict.info.updated}: {updated}
            </p>
          )}
        </div>
      </header>

      <div className="w-full py-8 sm:py-10">
        {/* Mobile TOC */}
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
                className="text-muted hover:text-primary flex min-h-[44px] items-center text-xs font-semibold transition-colors"
              >
                {section.heading}
              </a>
            ))}
            {faq && faq.length > 0 && (
              <a
                href="#faq"
                className="text-muted hover:text-primary flex min-h-[44px] items-center text-xs font-semibold transition-colors"
              >
                {dict.info.faqTitle}
              </a>
            )}
          </nav>
        </details>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
          {/* Desktop Sticky Sidebar TOC */}
          <aside className="hidden lg:block">
            <div className="border-line bg-surface sticky top-20 flex flex-col gap-2 rounded-[var(--radius-card)] border p-4">
              <span className="text-ink text-xs font-bold tracking-wider uppercase">{dict.info.toc}</span>
              <nav aria-label={dict.info.toc} className="mt-2 flex flex-col gap-1">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="text-muted hover:text-primary rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                  >
                    {section.heading}
                  </a>
                ))}
                {faq && faq.length > 0 && (
                  <a
                    href="#faq"
                    className="text-muted hover:text-primary rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                  >
                    {dict.info.faqTitle}
                  </a>
                )}
              </nav>
            </div>
          </aside>

          {/* Main Content Area */}
          <div className="flex flex-col gap-8">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <h2 className="font-display text-ink text-xl font-bold sm:text-2xl">{section.heading}</h2>
                <div className="mt-3 flex flex-col gap-3 leading-relaxed">
                  {section.paragraphs.map((p, i) => (
                    <p key={i} className="text-muted text-sm leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="text-muted ms-5 flex list-disc flex-col gap-1.5 text-sm">
                      {section.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}

            {/* FAQ Accordion Section */}
            {faq && faq.length > 0 && (
              <section id="faq" className="border-line scroll-mt-24 border-t pt-8">
                <h2 className="font-display text-ink text-xl font-bold sm:text-2xl">{dict.info.faqTitle}</h2>
                <div className="mt-5 flex flex-col gap-3">
                  {faq.map((item) => (
                    <details
                      key={item.id}
                      className="border-line bg-surface group rounded-[var(--radius-card)] border p-4 transition-all"
                    >
                      <summary className="text-ink flex min-h-[44px] cursor-pointer list-none items-center justify-between text-sm font-bold select-none [&::-webkit-details-marker]:hidden">
                        <span>{item.question}</span>
                        <svg
                          aria-hidden="true"
                          className="text-muted h-5 w-5 shrink-0 transition-transform group-open:rotate-180"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                        >
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.21 8.27a.75.75 0 01.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </summary>
                      <p className="text-muted border-line mt-3 border-t pt-3 text-xs leading-relaxed">{item.answer}</p>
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
