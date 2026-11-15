/**
 * Dashboard charts for the admin and teacher dashboards (owner request 2026-11-15; they used to
 * be on the home page): real numbers only, one series each, in the brand
 * primary. Built in plain HTML so they follow the theme tokens and dark mode; every mark has a hover
 * tooltip and each chart has a table view for screen readers and anyone who prefers numbers.
 */

import type { DashboardCharts as Charts } from "@/server/modules/reports/service/reports.service";

export function DashboardCharts({
  locale,
  charts,
  scope,
}: {
  locale: string;
  charts: Charts;
  /** platform = all students and new accounts; teacher = the teacher's subjects and new enrollments */
  scope: "platform" | "teacher";
}) {
  const ar = locale === "ar";
  const n = new Intl.NumberFormat(ar ? "ar-SA-u-nu-latn" : "en-US");
  const monthName = new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory-nu-latn" : "en-US", {
    month: "short",
    timeZone: "UTC",
  });
  const monthLabel = (m: string) => monthName.format(new Date(`${m}-01T00:00:00Z`));

  const unis = charts.byUniversity.filter((u) => u.n > 0);
  const months = charts.byMonth;
  const monthTotal = months.reduce((s, m) => s + m.n, 0);
  const teacher = scope === "teacher";
  if (!unis.length && !monthTotal)
    return (
      <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-5 text-sm">
        {ar ? "لسه مفيش أرقام كفاية للرسوم البيانية." : "Not enough data for charts yet."}
      </p>
    );

  const maxUni = Math.max(1, ...unis.map((u) => u.n));
  const maxMonth = Math.max(1, ...months.map((m) => m.n));
  const thisMonth = months.at(-1)?.n ?? 0;

  return (
    <section aria-labelledby="charts-title" className="flex flex-col gap-5">
      <h2 id="charts-title" className="text-ink text-lg font-black">
        {teacher
          ? ar
            ? "طلاب موادك بالأرقام"
            : "Your subjects in numbers"
          : ar
            ? "المنصة بالأرقام"
            : "Platform in numbers"}
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {unis.length > 0 && (
          <figure className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5">
            <figcaption className="text-ink font-black">
              {teacher
                ? ar
                  ? "طلابك حسب الجامعة"
                  : "Your students by university"
                : ar
                  ? "الطلاب حسب الجامعة"
                  : "Students by university"}
            </figcaption>
            <ul className="flex flex-col gap-3">
              {unis.map((u) => {
                const name = ar ? u.nameAr : u.nameEn;
                return (
                  <li key={u.nameEn} className="group relative flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-ink truncate font-bold">{name}</span>
                      <span className="text-muted shrink-0 font-bold tabular-nums">{n.format(u.n)}</span>
                    </div>
                    <div className="bg-surface-2 h-2.5 overflow-hidden rounded-full">
                      <div
                        className="bg-primary h-full rounded-full transition-opacity group-hover:opacity-80"
                        style={{ width: `${Math.max(2, (u.n / maxUni) * 100)}%` }}
                        title={`${name}: ${n.format(u.n)}`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <TableView
              ar={ar}
              head={[ar ? "الجامعة" : "University", ar ? "الطلاب" : "Students"]}
              rows={unis.map((u) => [ar ? u.nameAr : u.nameEn, n.format(u.n)])}
            />
          </figure>
        )}

        {monthTotal > 0 && (
          <figure className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-ink font-black">
                {teacher
                  ? ar
                    ? "اشتراكات جديدة كل شهر"
                    : "New enrollments per month"
                  : ar
                    ? "الطلاب الجدد كل شهر"
                    : "New students per month"}
              </span>
              <span className="text-muted text-sm">
                {ar ? "الشهر ده: " : "This month: "}
                <span className="text-ink font-black tabular-nums">{n.format(thisMonth)}</span>
              </span>
            </figcaption>
            {/* Time runs left to right, like every chart on the site (charts are LTR). */}
            <div dir="ltr" className="flex flex-col gap-2">
              <div className="border-line flex h-40 items-end gap-2 border-b sm:gap-3">
                {months.map((m) => (
                  <div key={m.month} className="group relative flex h-full flex-1 items-end justify-center">
                    <span
                      aria-hidden="true"
                      className="bg-ink text-surface pointer-events-none absolute -top-1 z-10 -translate-y-full rounded-md px-2 py-1 text-xs font-bold whitespace-nowrap opacity-0 transition-opacity group-hover:opacity-100"
                    >
                      {monthLabel(m.month)}: {n.format(m.n)}
                    </span>
                    <div
                      className="bg-primary w-full max-w-10 rounded-t-[4px] transition-opacity group-hover:opacity-80"
                      style={{ height: m.n ? `${Math.max(3, (m.n / maxMonth) * 100)}%` : "0" }}
                      title={`${monthLabel(m.month)}: ${n.format(m.n)}`}
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-2 sm:gap-3">
                {months.map((m) => (
                  <span key={m.month} className="text-muted flex-1 text-center text-xs">
                    {monthLabel(m.month)}
                  </span>
                ))}
              </div>
            </div>
            <TableView
              ar={ar}
              head={[
                ar ? "الشهر" : "Month",
                teacher ? (ar ? "اشتراكات جديدة" : "New enrollments") : ar ? "طلاب جدد" : "New students",
              ]}
              rows={months.map((m) => [monthLabel(m.month), n.format(m.n)])}
            />
          </figure>
        )}
      </div>
    </section>
  );
}

function TableView({ ar, head, rows }: { ar: boolean; head: [string, string]; rows: string[][] }) {
  return (
    <details className="text-sm">
      <summary className="text-primary cursor-pointer font-bold">{ar ? "اعرضها كجدول" : "Show as a table"}</summary>
      <table className="mt-2 w-full text-start">
        <thead>
          <tr className="text-muted">
            <th className="py-1 text-start font-bold">{head[0]}</th>
            <th className="py-1 text-end font-bold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b]) => (
            <tr key={a} className="border-line border-t">
              <td className="py-1">{a}</td>
              <td className="py-1 text-end tabular-nums">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
