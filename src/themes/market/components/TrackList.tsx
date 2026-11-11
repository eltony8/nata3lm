import Link from "next/link";
import type { TrackListProps } from "../../contracts";

const categoryIcons: Record<string, React.ReactNode> = {
  university: (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  ),
  qudurat: (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 3v18h18" />
      <path d="m19 9-5 5-4-4-3 3" />
    </svg>
  ),
  tahsili: (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 2v7.31M14 9.3V1.99M8.5 2h7M14 9.3a6.5 6.5 0 1 1-4 0" />
      <path d="M5.52 16h12.96" />
    </svg>
  ),
};

export function TrackList({ title, items }: TrackListProps) {
  return (
    <section className="mx-auto w-full max-w-[1300px] px-4 py-8 sm:px-6" aria-labelledby="tracks-heading">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="tracks-heading" className="font-display text-ink text-xl font-bold sm:text-2xl">
          {title}
        </h2>
      </div>

      {/* Row of dense category tiles with icon and count/style pill */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="border-line bg-surface hover:border-primary group flex items-center justify-between gap-4 rounded-[var(--radius-card)] border p-4 no-underline transition-all hover:shadow-xs"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="bg-primary-soft text-primary group-hover:bg-primary group-hover:text-primary-ink flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] transition-colors">
                {categoryIcons[item.id] ?? (
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="m10 15 5-3-5-3v6Z" />
                  </svg>
                )}
              </span>
              <div className="min-w-0">
                <span className="text-ink group-hover:text-primary block truncate text-sm font-bold transition-colors">
                  {item.title}
                </span>
                <span className="text-muted block truncate text-xs">{item.text}</span>
              </div>
            </div>

            {/* Marketplace chevron arrow */}
            <span className="text-muted group-hover:text-primary shrink-0 transition-colors">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
