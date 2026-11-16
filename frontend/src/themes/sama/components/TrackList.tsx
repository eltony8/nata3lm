import Link from "next/link";
import type { TrackListProps } from "../../contracts";

/** The ways in (universities, Qudurat, Tahsili) as a compact row under the hero. */
export function TrackList({ items, title }: TrackListProps) {
  return (
    <section aria-labelledby="tracks-title" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
      <h2 id="tracks-title" className="font-display text-ink mb-3 text-xl font-black">
        {title}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="group border-line bg-surface hover:border-primary flex items-center justify-between gap-3 rounded-[var(--radius-card)] border p-4 no-underline"
            >
              <span>
                <span className="text-ink group-hover:text-primary block font-bold">{item.title}</span>
                <span className="text-muted block text-sm">{item.text}</span>
              </span>
              <svg
                className="text-muted size-5 shrink-0 rtl:rotate-180"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
