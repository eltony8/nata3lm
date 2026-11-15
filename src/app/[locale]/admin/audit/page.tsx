import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/server/auth/session";
import { loadAuditFacets, loadAuditLog } from "@/server/modules/reports/controller/admin.queries";
import { TeachShell } from "@/components/assessment/TeachShell";
import { formatDateTime } from "@/components/assessment/format";
import { Card, Empty, Forbidden, isForbidden, PageTitle } from "@/components/admin-reports/ui";

export const instant = false;

type SP = { actor?: string; entity?: string; action?: string; from?: string; to?: string; before?: string };
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SP> };

export default async function AuditPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <Suspense fallback={<div className="bg-surface min-h-screen" />}>
      <Content locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

const json = (v: unknown) => (v === null || v === undefined ? "—" : JSON.stringify(v, null, 2));

async function Content({ locale, searchParams }: { locale: Locale; searchParams: Promise<SP> }) {
  const ar = locale === "ar";
  const path = `/${locale}/admin/audit`;
  const user = await requireUser(locale, path);
  const sp = await searchParams;
  const clean = (s?: string) => (typeof s === "string" && s.trim() ? s.trim().slice(0, 200) : undefined);
  const date = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
  const filter = {
    actorId: clean(sp.actor),
    entity: clean(sp.entity),
    action: clean(sp.action),
    from: date(sp.from),
    to: date(sp.to) ? new Date(new Date(sp.to!).getTime() + 86_400_000).toISOString() : undefined,
    before: clean(sp.before),
  };
  let log;
  let facets;
  try {
    [log, facets] = await Promise.all([loadAuditLog(user, filter), loadAuditFacets(user)]);
  } catch (e) {
    if (!isForbidden(e)) throw e;
    return (
      <TeachShell locale={locale} user={user} path={path}>
        <Forbidden locale={locale} />
      </TeachShell>
    );
  }
  const input =
    "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm";
  const next = new URLSearchParams(
    Object.entries({ ...sp, before: log.nextBefore ? String(log.nextBefore) : "" }).filter(([, v]) => v) as [
      string,
      string,
    ][],
  );
  const prefixes = [...new Set(facets.actions.map((a) => a.split(".")[0] + "."))];

  return (
    <TeachShell locale={locale} user={user} path={path}>
      <PageTitle
        title={ar ? "سجل التعديلات" : "Audit log"}
        back={{ href: `/${locale}/admin`, label: ar ? "← لوحة التحكم" : "← Dashboard" }}
      />
      <form
        method="get"
        className="border-line bg-surface grid gap-3 rounded-[var(--radius-card)] border p-4 sm:grid-cols-3"
      >
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "مين (id المستخدم)" : "Actor (user id)"}
          <input name="actor" defaultValue={sp.actor} className={input} dir="ltr" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "النوع" : "Entity"}
          <select name="entity" defaultValue={sp.entity ?? ""} className={input}>
            <option value="">{ar ? "الكل" : "All"}</option>
            {facets.entities.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "العملية" : "Action"}
          <select name="action" defaultValue={sp.action ?? ""} className={input}>
            <option value="">{ar ? "الكل" : "All"}</option>
            {prefixes.map((p) => (
              <option key={p} value={p}>
                {p}*
              </option>
            ))}
            {facets.actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "من" : "From"}
          <input type="date" name="from" defaultValue={sp.from} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          {ar ? "لحد" : "To"}
          <input type="date" name="to" defaultValue={sp.to} className={input} />
        </label>
        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="bg-primary text-primary-ink min-h-[44px] flex-1 rounded-[var(--radius-control)] px-4 text-sm font-bold"
          >
            {ar ? "فلتر" : "Filter"}
          </button>
          <Link
            href={path}
            className="border-line text-ink flex min-h-[44px] items-center rounded-[var(--radius-control)] border px-3 text-sm"
          >
            {ar ? "امسح" : "Clear"}
          </Link>
        </div>
      </form>

      <Card>
        {log.items.length === 0 ? (
          <Empty text={ar ? "مفيش نتايج." : "No entries."} />
        ) : (
          <ol className="flex flex-col">
            {log.items.map((e) => (
              <li key={e.id} className="border-line border-b py-3 last:border-0">
                <details>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 text-sm [&::-webkit-details-marker]:hidden">
                    <code className="text-primary font-bold" dir="ltr">
                      {e.action}
                    </code>
                    <span className="text-ink">{e.actorName ?? e.actorId ?? "system"}</span>
                    <span className="text-muted text-xs" dir="ltr">
                      {e.entity}
                      {e.entityId ? ` · ${e.entityId}` : ""}
                    </span>
                    <time className="text-muted ms-auto text-xs" dateTime={new Date(e.at).toISOString()}>
                      {formatDateTime(e.at, locale)}
                    </time>
                  </summary>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2" dir="ltr">
                    <pre className="bg-surface-2 max-h-64 overflow-auto rounded-[var(--radius-control)] p-2 text-xs">
                      before: {json(e.before)}
                    </pre>
                    <pre className="bg-surface-2 max-h-64 overflow-auto rounded-[var(--radius-control)] p-2 text-xs">
                      after: {json(e.after)}
                    </pre>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        )}
        {log.nextBefore && (
          <Link href={`${path}?${next}`} className="text-primary mt-3 inline-block text-sm font-bold">
            {ar ? "أقدم ←" : "Older →"}
          </Link>
        )}
      </Card>
    </TeachShell>
  );
}
