import Link from "next/link";
import type { TrackListProps } from "../../contracts";

const icons: Record<string, React.ReactNode> = {
  university: <path d="M3 9l9-5 9 5-9 5z M7 11v5c0 1 2.5 3 5 3s5-2 5-3v-5" />,
  qudurat: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  tahsili: <path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3" />,
};

export function TrackList({ title, items }: TrackListProps) {
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6" aria-labelledby="tracks-title">
      <h2 id="tracks-title" className="font-display mb-5 text-2xl font-bold">
        {title}
      </h2>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              className="border-line bg-surface text-ink hover:border-primary flex h-full items-start gap-3.5 rounded-[var(--radius-card)] border p-5 no-underline transition-colors"
            >
              <span className="bg-primary-soft flex h-12 w-12 flex-none items-center justify-center rounded-[var(--radius-control)]">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--color-primary)"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {icons[item.id]}
                </svg>
              </span>
              <span className="flex flex-col gap-1">
                <strong className="text-lg">{item.title}</strong>
                <span className="text-muted leading-[1.7]">{item.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
