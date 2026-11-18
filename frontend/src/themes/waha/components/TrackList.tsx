import Link from "next/link";
import type { TrackListProps } from "../../contracts";

/** The ways in (universities, Qudurat, Tahsili) as a row of underlined tabs on a mint fade. */
export function TrackList({ items, title }: TrackListProps) {
  return (
    <section aria-labelledby="tracks-title" className="from-surface-2 to-bg bg-gradient-to-b">
      <div className="relative mx-auto max-w-7xl overflow-hidden px-4 pt-10 sm:px-6 lg:px-8">
        <span className="absolute end-8 top-6 size-14 rounded-ss-full bg-[var(--waha-sage)]" aria-hidden="true" />
        <h2 id="tracks-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
          {title}
        </h2>
        <ul className="border-line-strong mt-5 flex gap-1 overflow-x-auto border-b">
          {items.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                title={item.text}
                className="text-ink hover:border-primary hover:text-primary -mb-px inline-flex min-h-11 items-center border-b-2 border-transparent px-4 font-bold no-underline"
              >
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
