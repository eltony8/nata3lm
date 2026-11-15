import Link from "next/link";
import type { TrackListProps } from "../../contracts";

export function TrackList({ items, title }: TrackListProps) {
  return (
    <section className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between pb-4">
        <h2 className="font-display text-xl font-black text-purple-950">{title}</h2>
        <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-900">
          {items.length}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between rounded-[20px] border border-purple-100 bg-white p-5 no-underline shadow-xs transition-all hover:border-purple-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-purple-50 text-base font-bold text-purple-700">
                #
              </div>
              <div>
                <h3 className="text-sm font-bold text-purple-950 transition-colors group-hover:text-purple-700">
                  {item.title}
                </h3>
                <p className="text-xs text-purple-800/60">{item.text}</p>
              </div>
            </div>

            <svg
              className="size-5 text-purple-400 transition-transform group-hover:translate-x-1 rtl:rotate-180"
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
