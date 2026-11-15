import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@shared/i18n";
import { formatSar } from "@shared/money";

/** Small building blocks for the admin/teacher report pages (T-014). Theme tokens only. */

export const sar = (halalas: number, locale: Locale) => formatSar(halalas, locale);
export const pct = (bps: number) => `${Math.round(bps / 100)}%`;
export const num = (n: number, locale: Locale) =>
  new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-latn" : "en-US").format(n);

export function PageTitle({ title, back }: { title: string; back?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-1">
      {back && (
        <Link href={back.href} className="text-muted hover:text-ink text-sm">
          {back.label}
        </Link>
      )}
      <h1 className="font-display text-ink text-2xl font-black sm:text-3xl">{title}</h1>
    </div>
  );
}

export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="border-line bg-surface rounded-[var(--radius-card)] border p-4 sm:p-5">
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-ink text-base font-black">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  href,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  href?: string;
  tone?: "default" | "alert";
}) {
  const body = (
    <>
      <span className="text-muted text-xs font-bold">{label}</span>
      <span
        className={`mt-1 block text-2xl font-black tabular-nums ${tone === "alert" ? "text-rose-700 dark:text-rose-300" : "text-ink"}`}
      >
        <bdi>{value}</bdi>
      </span>
    </>
  );
  const cls =
    "border-line bg-surface flex flex-col rounded-[var(--radius-card)] border p-4 no-underline transition-colors";
  return href ? (
    <Link href={href} className={`${cls} hover:border-primary`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;
}

/** Accessible horizontal bars: a real table for screen readers, bars for the eye. */
export function Bars({
  rows,
  format = (v) => String(v),
  caption,
}: {
  rows: { label: string; value: number }[];
  format?: (v: number) => string;
  caption: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <Empty />;
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row" className="text-muted w-28 py-1 pe-3 text-start font-medium whitespace-nowrap" dir="ltr">
              {r.label}
            </th>
            <td className="w-full py-1">
              <div className="flex items-center gap-2">
                <div
                  className="bg-primary h-3 rounded-full"
                  style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }}
                  aria-hidden="true"
                />
                <span className="text-ink text-xs font-bold whitespace-nowrap tabular-nums">
                  <bdi>{format(r.value)}</bdi>
                </span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Empty({ text = "—" }: { text?: string }) {
  return <p className="text-muted py-4 text-center text-sm">{text}</p>;
}

/** Scrollable table that never widens the page. */
export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-line border-b">
            {head.map((h) => (
              <th key={h} scope="col" className="text-muted px-2 py-2 text-start text-xs font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-line border-b last:border-0">
              {r.map((c, k) => (
                <td key={k} className="text-ink px-2 py-2 align-top tabular-nums">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Forbidden({ locale }: { locale: Locale }) {
  return (
    <div
      role="alert"
      className="border-line bg-surface mx-auto max-w-lg rounded-[var(--radius-card)] border p-8 text-center"
    >
      <p className="text-4xl" aria-hidden>
        🔒
      </p>
      <p className="text-ink mt-2 font-bold">
        {locale === "ar" ? "الصفحة دي مش مسموحة لحسابك." : "Your account can't open this page."}
      </p>
      <p className="text-muted mt-1 text-xs">403</p>
    </div>
  );
}

export const isForbidden = (e: unknown) => (e as { name?: string })?.name === "ForbiddenError";
