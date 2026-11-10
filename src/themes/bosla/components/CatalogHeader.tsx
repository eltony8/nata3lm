import Link from "next/link";
import type { CatalogHeaderProps } from "../../contracts";

export function CatalogHeader({ title, subtitle, breadcrumbs, filterChips, dict }: CatalogHeaderProps) {
  return (
    <div className="mb-8">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label={dict.catalog.breadcrumbsLabel} className="mb-4">
          <ol className="text-muted flex flex-wrap items-center gap-2 text-sm">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={crumb.href || idx} className="flex items-center gap-2">
                  {idx > 0 && (
                    <span aria-hidden="true" className="opacity-40">
                      /
                    </span>
                  )}
                  {isLast || !crumb.href ? (
                    <span aria-current="page" className="text-ink font-semibold">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      href={crumb.href}
                      className="text-muted hover:text-ink no-underline transition-colors hover:underline"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <h1 className="font-display text-ink text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {subtitle && <p className="text-muted mt-2.5 text-base leading-relaxed sm:text-lg">{subtitle}</p>}

      {filterChips && filterChips.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2.5" role="group" aria-label={dict.catalog.filterByBranch}>
          {filterChips.map((chip) => (
            <Link
              key={chip.href}
              href={chip.href}
              aria-current={chip.active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] px-4 py-2 text-sm font-bold no-underline transition-colors ${
                chip.active
                  ? "bg-primary text-primary-ink"
                  : "border-line bg-surface text-ink hover:bg-surface-2 border"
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
