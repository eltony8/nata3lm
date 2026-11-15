import Link from "next/link";
import type { CatalogHeaderProps } from "../../contracts";

export function CatalogHeader({ title, subtitle, breadcrumbs, filterChips, dict }: CatalogHeaderProps) {
  return (
    <div className="mb-6">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label={dict.catalog.breadcrumbsLabel} className="mb-3">
          <ol className="text-muted flex flex-wrap items-center gap-1.5 text-xs">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={crumb.href || idx} className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <span aria-hidden="true" className="opacity-40">
                      /
                    </span>
                  )}
                  {isLast || !crumb.href ? (
                    <span aria-current="page" className="text-ink font-bold">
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

      {/* Title & Subtitle */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-ink text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-muted text-sm leading-relaxed">{subtitle}</p>}
      </div>

      {/* Filter chips as a horizontal scrollable bar */}
      {filterChips && filterChips.length > 0 && (
        <div className="border-line mt-4 border-b pb-3">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="group"
            aria-label={dict.catalog.filterByBranch}
          >
            {filterChips.map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                aria-current={chip.active ? "page" : undefined}
                className={`inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-full px-4 text-xs font-bold whitespace-nowrap no-underline transition-colors ${
                  chip.active
                    ? "bg-primary text-primary-ink shadow-xs"
                    : "border-line bg-surface text-ink hover:bg-surface-2 border"
                }`}
              >
                {chip.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
