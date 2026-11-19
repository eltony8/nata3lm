import Image from "next/image";
import Link from "next/link";
import type { TrackListProps } from "../../contracts";

const PHOTOS: Record<string, string> = {
  university: "/media/library-round.webp",
  qudurat: "/media/learn-tiles.webp",
  tahsili: "/media/study-dice.webp",
};

/** The ways in (universities, Qudurat, Tahsili) as large photo cards on a mint fade. */
export function TrackList({ items, title }: TrackListProps) {
  return (
    <section aria-labelledby="tracks-title" className="from-surface-2 to-bg bg-gradient-to-b">
      <div className="reveal relative mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <h2 id="tracks-title" className="font-display text-ink text-2xl font-black sm:text-3xl">
          {title}
        </h2>
        <ul className="mt-5 grid gap-4 md:grid-cols-3">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="group lift relative flex h-52 items-end overflow-hidden rounded-[var(--radius-card)] p-5 text-white no-underline"
              >
                <Image
                  src={PHOTOS[item.id] ?? PHOTOS.university}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 33vw, 100vw"
                  className="zoom object-cover"
                />
                <span
                  className="from-deep via-deep/70 absolute inset-0 bg-gradient-to-t to-transparent"
                  aria-hidden="true"
                />
                <span className="relative flex w-full items-end justify-between gap-3">
                  <span>
                    <span className="font-display block text-xl font-black">{item.title}</span>
                    <span className="block text-sm text-white/85">{item.text}</span>
                  </span>
                  <span
                    className="bg-signal text-deep waha-arrow grid size-10 shrink-0 place-items-center rounded-full"
                    aria-hidden="true"
                  >
                    <svg
                      className="size-5 rtl:rotate-180"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
