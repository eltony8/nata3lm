import Link from "next/link";
import type { CatalogHeaderProps } from "../../contracts";

export function CatalogHeader({ title, subtitle, breadcrumbs, filterChips, dict }: CatalogHeaderProps) {
  return (
    <div className="mb-6">
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label={dict.catalog.breadcrumbsLabel} className="mb-3">
          <ol className="flex flex-wrap items-center gap-2 text-xs text-purple-600/70">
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
                    <span aria-current="page" className="font-bold text-purple-950">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      href={crumb.href}
                      className="text-purple-600 no-underline transition-colors hover:text-purple-950"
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
        <h1 className="font-display text-2xl font-black text-purple-950 sm:text-3xl">{title}</h1>
        {subtitle && <p className="text-sm leading-relaxed text-purple-800/70">{subtitle}</p>}
      </div>

      {/* Filter chips bar */}
      {filterChips && filterChips.length > 0 && (
        <div className="mt-5 border-b border-purple-100 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group">
            {filterChips.map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                aria-current={chip.active ? "true" : undefined}
                className={`rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap no-underline transition-all ${
                  chip.active
                    ? "bg-[#6B1D8B] text-white shadow-xs"
                    : "border border-purple-200/80 bg-white text-purple-900 hover:bg-purple-50"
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
