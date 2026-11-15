import Link from "next/link";
import type { TrackListProps } from "../../contracts";

export function TrackList({ items, title }: TrackListProps) {
  return (
    <section className="bg-surface-2 px-4 py-8 sm:px-6 lg:ps-72 lg:pe-8">
      <div className="flex items-center justify-between pb-4">
        <h2 className="font-display text-ink text-xl font-black">{title}</h2>
        <span className="text-muted text-xs font-semibold">{items.length}</span>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="border-line bg-surface hover:border-primary group flex items-center justify-between rounded-[var(--radius-card)] border p-4 no-underline shadow-xs transition-all hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <div className="bg-primary-soft text-primary flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-bold">
                #
              </div>
              <div>
                <h3 className="text-ink group-hover:text-primary text-sm font-bold transition-colors">{item.title}</h3>
                <p className="text-muted text-xs">{item.text}</p>
              </div>
            </div>

            <svg
              className="text-muted group-hover:text-primary size-5 transition-transform group-hover:translate-x-1 rtl:rotate-180"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        ))}
      </div>
    </section>
  );
}
