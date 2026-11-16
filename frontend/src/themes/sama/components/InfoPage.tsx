import type { InfoPageProps } from "../../contracts";

export function InfoPage({ dict, title, intro, updated, sections, faq }: InfoPageProps) {
  return (
    <article className="flex flex-col px-4 py-8 sm:px-6 lg:px-8">
      {/* Header banner */}
      <header className="bg-deep rounded-[24px] p-8 text-white shadow-lg">
        <div className="flex max-w-[72ch] flex-col gap-2.5">
          <h1 className="font-display text-2xl font-black text-white sm:text-3xl md:text-4xl">{title}</h1>
          <p className="text-sm leading-relaxed text-white/80 sm:text-base">{intro}</p>
          {updated && (
            <p className="text-xs font-semibold text-white/75">
              {dict.info.updated}: {updated}
            </p>
          )}
        </div>
      </header>

      <div className="w-full py-8 sm:py-10">
        {/* Mobile TOC */}
        <details
          data-testid="mobile-toc"
          className="border-line bg-surface mb-8 rounded-[20px] border p-4 shadow-xs lg:hidden"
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
                className="text-primary hover:text-ink flex min-h-[44px] items-center text-xs font-semibold transition-colors"
              >
                {section.heading}
              </a>
            ))}
            {faq && faq.length > 0 && (
              <a
                href="#faq"
                className="text-primary hover:text-ink flex min-h-[44px] items-center text-xs font-semibold transition-colors"
              >
                {dict.info.faqTitle}
              </a>
            )}
          </nav>
        </details>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_240px]">
          {/* Main content */}
          <div className="space-y-10">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
                <h2 className="font-display text-ink text-xl font-bold">{section.heading}</h2>
                <div className="text-ink space-y-3 text-sm leading-relaxed">
                  {section.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                  {section.bullets && (
                    <ul className="list-inside list-disc space-y-1.5 ps-2">
                      {section.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}

            {faq && faq.length > 0 && (
              <section id="faq" className="scroll-mt-24 space-y-4">
                <h2 className="font-display text-ink text-xl font-bold">{dict.info.faqTitle}</h2>
                <div className="space-y-3">
                  {faq.map((item) => (
                    <details key={item.id} className="border-line bg-surface rounded-[18px] border p-5 shadow-xs">
                      <summary className="text-ink flex cursor-pointer list-none items-center justify-between font-bold select-none [&::-webkit-details-marker]:hidden">
                        <span>{item.question}</span>
                        <span className="text-muted ms-2">+</span>
                      </summary>
                      <p className="text-ink mt-3 text-xs leading-relaxed">{item.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Desktop Sticky TOC */}
          <aside className="hidden lg:block">
            <div className="border-line bg-surface sticky top-28 rounded-[20px] border p-5 shadow-xs">
              <h3 className="font-display text-ink mb-3 text-xs font-bold tracking-wider uppercase">{dict.info.toc}</h3>
              <nav aria-label={dict.info.toc} className="flex flex-col gap-2">
                {sections.map((section) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="text-primary hover:text-ink text-xs font-medium transition-colors"
                  >
                    {section.heading}
                  </a>
                ))}
                {faq && faq.length > 0 && (
                  <a href="#faq" className="text-primary hover:text-ink text-xs font-medium transition-colors">
                    {dict.info.faqTitle}
                  </a>
                )}
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}
