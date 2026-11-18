import Link from "next/link";
import type { CatalogHeaderProps } from "../../contracts";

/** Page title in a deep green panel with the theme's shapes; filters sit underneath as pills. */
export function CatalogHeader({ title, subtitle, breadcrumbs, filterChips, dict }: CatalogHeaderProps) {
  return (
    <div className="mb-6">
      <div className="bg-deep waha-on-deep relative overflow-hidden rounded-[var(--radius-card)] px-6 py-10 text-center sm:py-14">
        <span className="absolute start-8 top-0 size-12 rounded-b-full bg-[var(--waha-sage)]" aria-hidden="true" />
        <span className="bg-signal absolute -end-5 -bottom-8 size-24 rounded-full" aria-hidden="true" />
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label={dict.catalog.breadcrumbsLabel} className="relative mb-3">
            <ol className="flex flex-wrap items-center justify-center gap-2 text-xs">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <li key={crumb.href || idx} className="flex items-center gap-2">
                    {idx > 0 && (
                      <span aria-hidden="true" className="opacity-50">
                        /
                      </span>
                    )}
                    {isLast || !crumb.href ? (
                      <span aria-current="page" className="font-bold text-white">
                        {crumb.label}
                      </span>
                    ) : (
                      <Link href={crumb.href} className="text-white/80 no-underline hover:text-white">
                        {crumb.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
        <h1 className="font-display relative text-3xl font-black text-white sm:text-4xl">{title}</h1>
        {subtitle && (
          <p className="relative mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-white/80">{subtitle}</p>
        )}
      </div>

      {filterChips && filterChips.length > 0 && (
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1" role="group">
          {filterChips.map((chip) => (
            <Link
              key={chip.href}
              href={chip.href}
              aria-current={chip.active ? "true" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full px-4 text-xs font-bold whitespace-nowrap no-underline ${
                chip.active ? "bg-primary text-primary-ink" : "bg-surface-2 text-ink hover:bg-line"
              }`}
            >
              {chip.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
