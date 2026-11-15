"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveHomeSettingsAction } from "@/server/actions/admin-commerce";

/** Admin: pick the home page subjects and their order, and whether the numbers and charts show. */

export type HomeSettings = {
  mode: "auto" | "manual";
  featuredIds: string[];
  limit: number;
  showStats: boolean;
  showCharts: boolean;
};

export type HomeCourseOption = {
  id: string;
  titleAr: string;
  titleEn: string;
  code: string | null;
  color: string;
  placeAr: string | null;
  placeEn: string | null;
};

const btn =
  "bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold disabled:opacity-50";
const iconBtn =
  "border-line text-ink grid size-9 place-items-center rounded-[var(--radius-control)] border text-sm font-bold disabled:opacity-30";

export function HomeSettingsForm({
  locale,
  initial,
  courses,
}: {
  locale: string;
  initial: HomeSettings;
  courses: HomeCourseOption[];
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const known = new Set(courses.map((c) => c.id));
  const [v, setV] = useState<HomeSettings>({
    ...initial,
    featuredIds: initial.featuredIds.filter((id) => known.has(id)),
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const byId = new Map(courses.map((c) => [c.id, c]));
  const picked = v.featuredIds.map((id) => byId.get(id)).filter((c): c is HomeCourseOption => !!c);
  const rest = courses.filter((c) => !v.featuredIds.includes(c.id));
  const title = (c: HomeCourseOption) => (ar ? c.titleAr : c.titleEn);
  const place = (c: HomeCourseOption) => (ar ? c.placeAr : c.placeEn);

  const move = (i: number, d: -1 | 1) => {
    const ids = [...v.featuredIds];
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setV({ ...v, featuredIds: ids });
  };
  const remove = (id: string) => setV({ ...v, featuredIds: v.featuredIds.filter((x) => x !== id) });
  const add = (id: string) => v.featuredIds.length < 24 && setV({ ...v, featuredIds: [...v.featuredIds, id] });

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await saveHomeSettingsAction(v);
        setBusy(false);
        setMsg(
          res.ok
            ? { ok: true, text: ar ? "اتحفظ، والصفحة الرئيسية اتحدّثت." : "Saved; the home page is updated." }
            : { ok: false, text: ar ? "ماتحفظش، جرّب تاني." : "Not saved, try again." },
        );
        if (res.ok) router.refresh();
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-black">
          {ar ? "المواد اللي تظهر في الرئيسية" : "Subjects on the home page"}
        </legend>
        <label className="flex min-h-[44px] items-start gap-3 text-sm font-bold">
          <input
            type="radio"
            name="mode"
            className="mt-1 size-5"
            checked={v.mode === "auto"}
            onChange={() => setV({ ...v, mode: "auto" })}
          />
          <span>
            {ar ? "تلقائي: الأكثر اشتراكًا" : "Automatic: most joined"}
            <span className="text-muted block text-xs font-normal">
              {ar ? "المنصة بترتّب المواد حسب عدد المشتركين." : "Subjects ordered by number of students."}
            </span>
          </span>
        </label>
        <label className="flex min-h-[44px] items-start gap-3 text-sm font-bold">
          <input
            type="radio"
            name="mode"
            className="mt-1 size-5"
            checked={v.mode === "manual"}
            onChange={() => setV({ ...v, mode: "manual" })}
          />
          <span>
            {ar ? "يدوي: إنت تختار المواد وترتيبها" : "Manual: you pick the subjects and their order"}
            <span className="text-muted block text-xs font-normal">
              {ar
                ? "المادة اللي فوق تظهر الأول. لو مختارتش ولا مادة، الرئيسية ترجع للتلقائي."
                : "The top subject shows first. With none picked, the home page falls back to automatic."}
            </span>
          </span>
        </label>
      </fieldset>

      {v.mode === "auto" ? (
        <label className="flex flex-col gap-1 text-sm font-bold sm:max-w-xs">
          {ar ? `عدد المواد في الرئيسية: ${v.limit}` : `Subjects on the home page: ${v.limit}`}
          <input
            type="range"
            min={3}
            max={12}
            value={v.limit}
            onChange={(e) => setV({ ...v, limit: Number(e.target.value) })}
          />
        </label>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="picked-title" className="flex flex-col gap-2">
            <h3 id="picked-title" className="text-sm font-black">
              {ar ? `بالترتيب في الرئيسية (${picked.length})` : `In home page order (${picked.length})`}
            </h3>
            {picked.length === 0 ? (
              <p className="border-line text-muted rounded-[var(--radius-card)] border border-dashed p-4 text-sm">
                {ar ? "ضيف مواد من القائمة." : "Add subjects from the list."}
              </p>
            ) : (
              <ol className="flex flex-col gap-2">
                {picked.map((c, i) => (
                  <li
                    key={c.id}
                    className="border-line bg-surface flex items-center gap-2 rounded-[var(--radius-control)] border p-2"
                  >
                    <span className="text-muted w-6 text-center text-sm font-black tabular-nums">{i + 1}</span>
                    <span className="size-3 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{title(c)}</span>
                      {place(c) && <span className="text-muted block truncate text-xs">{place(c)}</span>}
                    </span>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label={ar ? `طلّع ${title(c)} لفوق` : `Move ${title(c)} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      disabled={i === picked.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label={ar ? `نزّل ${title(c)} لتحت` : `Move ${title(c)} down`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      onClick={() => remove(c.id)}
                      aria-label={ar ? `شيل ${title(c)} من الرئيسية` : `Remove ${title(c)} from the home page`}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section aria-labelledby="rest-title" className="flex flex-col gap-2">
            <h3 id="rest-title" className="text-sm font-black">
              {ar ? "باقي المواد المنشورة" : "Other published subjects"}
            </h3>
            {rest.length === 0 ? (
              <p className="text-muted text-sm">{ar ? "كل المواد ظاهرة." : "Every subject is shown."}</p>
            ) : (
              <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
                {rest.map((c) => (
                  <li
                    key={c.id}
                    className="border-line flex items-center gap-2 rounded-[var(--radius-control)] border p-2"
                  >
                    <span className="size-3 shrink-0 rounded-full" style={{ background: c.color }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{title(c)}</span>
                      {place(c) && <span className="text-muted block truncate text-xs">{place(c)}</span>}
                    </span>
                    <button
                      type="button"
                      className="border-line text-primary min-h-[36px] rounded-[var(--radius-control)] border px-3 text-xs font-bold"
                      onClick={() => add(c.id)}
                      aria-label={ar ? `ضيف ${title(c)} للرئيسية` : `Add ${title(c)} to the home page`}
                    >
                      {ar ? "+ ضيف" : "+ Add"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-black">{ar ? "الأرقام والرسوم البيانية" : "Numbers and charts"}</legend>
        <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
          <input
            type="checkbox"
            className="size-5"
            checked={v.showStats}
            onChange={(e) => setV({ ...v, showStats: e.target.checked })}
          />
          {ar ? "اعرض أرقام المنصة (الطلاب، المواد، الدروس، الجامعات)" : "Show platform numbers"}
        </label>
        <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
          <input
            type="checkbox"
            className="size-5"
            checked={v.showCharts}
            onChange={(e) => setV({ ...v, showCharts: e.target.checked })}
          />
          {ar ? "اعرض الرسوم البيانية (الطلاب حسب الجامعة، والطلاب الجدد كل شهر)" : "Show charts"}
        </label>
      </fieldset>

      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btn} self-start`}>
        {ar ? "احفظ" : "Save"}
      </button>
    </form>
  );
}
