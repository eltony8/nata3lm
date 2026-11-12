import type { ReactNode } from "react";

/** Card used by the assessment pages; uses the theme's tokens only. */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`border-line bg-surface rounded-[var(--radius-card)] border p-5 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="border-line bg-surface mx-auto max-w-lg rounded-[var(--radius-card)] border p-8 text-center"
    >
      <p className="text-ink font-bold">{children}</p>
    </div>
  );
}

export function Chip({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" | "ok" | "bad" }) {
  const tones = {
    muted: "bg-surface-2 text-muted",
    primary: "bg-primary-soft text-primary",
    ok: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    bad: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}
