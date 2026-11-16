import Link from "next/link";
import type { CatalogHeaderProps } from "../../contracts";

export function CatalogHeader({ title, subtitle, breadcrumbs, filterChips, dict }: CatalogHeaderProps) {
  return (
    <div className="mb-6">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label={dict.catalog.breadcrumbsLabel} className="mb-3">
          <ol className="text-primary flex flex-wrap items-center gap-2 text-xs">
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
                    <span aria-current="page" className="text-ink font-bold">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link href={crumb.href} className="text-primary hover:text-ink no-underline transition-colors">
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
        <h1 className="font-display text-ink text-2xl font-black sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-ink text-sm leading-relaxed">{subtitle}</p>}
      </div>

      {/* Filter chips bar */}
      {filterChips && filterChips.length > 0 && (
        <div className="border-line mt-5 border-b pb-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
            {filterChips.map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                aria-current={chip.active ? "true" : undefined}
                className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap no-underline transition-all ${
                  chip.active
                    ? "bg-primary text-primary-ink shadow-xs"
                    : "border-line bg-surface text-ink hover:bg-primary-soft border"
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
