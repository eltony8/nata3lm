"use client";

import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { ThemeManifest } from "@/themes/contracts";
import { fontPairIds, overridesToCssVars, type ThemeOptions, type ThemeOverrides } from "@shared/theme-options";
import {
  activateThemeAction,
  resetThemeOverridesAction,
  saveThemeOverridesAction,
} from "@/server/modules/reports/controller/admin.controller";

export type StudioTheme = {
  id: string;
  active: boolean;
  manifest: ThemeManifest;
  options: ThemeOptions;
  overrides: ThemeOverrides | null;
};

const btn = "min-h-[40px] rounded-[var(--radius-control)] px-4 text-sm font-bold disabled:opacity-50";

/** Only what differs from the theme's defaults is saved (themeOverridesSchema). */
function diff(defaults: ThemeOptions, values: ThemeOptions): ThemeOverrides {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(values) as (keyof ThemeOptions)[]) if (values[k] !== defaults[k]) out[k] = values[k];
  return out as ThemeOverrides;
}

function Preview({ options, overrides }: { options: ThemeOptions; overrides: ThemeOverrides }) {
  const vars = overridesToCssVars(overrides) as CSSProperties;
  return (
    <div
      style={vars}
      className="bg-bg border-line overflow-hidden rounded-[var(--radius-card)] border"
      aria-hidden="true"
    >
      <div className="bg-surface border-line flex items-center justify-between border-b px-3 py-2">
        <span className="text-ink text-sm font-black">نتعلم</span>
        <span className="bg-primary text-primary-ink rounded-[var(--radius-control)] px-3 py-1 text-xs font-bold">
          سجّل دخول
        </span>
      </div>
      <div className="p-3">
        <div className="bg-surface border-line rounded-[var(--radius-card)] border p-3">
          <span className="bg-signal block h-1.5 w-10 rounded-full" />
          <p className="text-ink mt-2 text-sm font-bold">تراكيب البيانات</p>
          <p className="text-muted text-xs">12 درس · {options.font}</p>
          <span
            className={`mt-2 inline-block px-3 py-1 text-xs font-bold ${
              options.buttonStyle === "outline"
                ? "border-primary text-primary rounded-[var(--radius-control)] border"
                : options.buttonStyle === "pill"
                  ? "bg-primary text-primary-ink rounded-full"
                  : options.buttonStyle === "sharp"
                    ? "bg-primary text-primary-ink"
                    : "bg-primary text-primary-ink rounded-[var(--radius-control)]"
            }`}
          >
            اشترك
          </span>
        </div>
      </div>
    </div>
  );
}

function Customizer({ locale, theme, onDone }: { locale: Locale; theme: StudioTheme; onDone: () => void }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [values, setValues] = useState<ThemeOptions>(theme.options);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const overrides = diff(theme.manifest.defaults, values);
  const set = <K extends keyof ThemeOptions>(k: K, v: ThemeOptions[K]) => setValues((s) => ({ ...s, [k]: v }));
  const input =
    "border-line bg-surface text-ink min-h-[40px] w-full rounded-[var(--radius-control)] border px-2 text-sm";
  const select = <K extends keyof ThemeOptions>(k: K, label: string, opts: readonly string[]) => (
    <label className="flex flex-col gap-1 text-xs font-bold">
      {label}
      <select className={input} value={values[k] as string} onChange={(e) => set(k, e.target.value as ThemeOptions[K])}>
        {opts.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
  const color = (k: "primary" | "secondary" | "background" | "text", label: string) => (
    <label className="flex items-center justify-between gap-2 text-xs font-bold">
      {label}
      <span className="flex items-center gap-2">
        <code className="text-muted text-xs" dir="ltr">
          {values[k]}
        </code>
        <input
          type="color"
          value={values[k]}
          onChange={(e) => set(k, e.target.value)}
          className="h-9 w-12 cursor-pointer"
        />
      </span>
    </label>
  );

  return (
    <div className="border-primary mt-3 grid gap-4 rounded-[var(--radius-card)] border-2 p-4 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        {color("primary", ar ? "اللون الأساسي" : "Primary")}
        {color("secondary", ar ? "اللون التاني (الإشارة)" : "Secondary (signal)")}
        {color("background", ar ? "الخلفية" : "Background")}
        {color("text", ar ? "لون الكلام" : "Text")}
        <div className="grid grid-cols-2 gap-3">
          {select("font", ar ? "الخط" : "Font", fontPairIds)}
          {select("radius", ar ? "استدارة الحواف" : "Corners", ["none", "sm", "md", "lg", "xl"])}
          {select("buttonStyle", ar ? "شكل الزراير" : "Buttons", ["solid", "outline", "pill", "sharp"])}
          {select("mode", ar ? "فاتح / غامق" : "Light / dark", ["light", "dark", "system"])}
          {select("headerStyle", ar ? "الهيدر" : "Header", theme.manifest.headerStyles)}
          {select("footerStyle", ar ? "الفوتر" : "Footer", theme.manifest.footerStyles)}
          {select("cardStyle", ar ? "الكروت" : "Cards", theme.manifest.cardStyles)}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <p className="text-muted text-xs font-bold">{ar ? "معاينة" : "Preview"}</p>
        <Preview options={values} overrides={overrides} />
        {msg && (
          <p
            role={msg.ok ? "status" : "alert"}
            className={`text-sm font-bold ${msg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
          >
            {msg.text}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            className={`${btn} bg-primary text-primary-ink`}
            onClick={async () => {
              setBusy(true);
              const res = await saveThemeOverridesAction(theme.id, overrides);
              setBusy(false);
              setMsg(
                res.ok
                  ? { ok: true, text: ar ? "اتحفظ. ظهر لكل الزوار." : "Saved for every visitor." }
                  : { ok: false, text: ar ? "ماتحفظش." : "Not saved." },
              );
              if (res.ok) router.refresh();
            }}
          >
            {ar ? "احفظ" : "Save"}
          </button>
          <button
            type="button"
            disabled={busy}
            className={`${btn} border-line text-ink border`}
            onClick={async () => {
              if (!window.confirm(ar ? "ترجّع الثيم لإعداداته الأصلية؟" : "Reset this theme to its defaults?")) return;
              setBusy(true);
              const res = await resetThemeOverridesAction(theme.id);
              setBusy(false);
              if (res.ok) {
                setValues(theme.manifest.defaults);
                setMsg({ ok: true, text: ar ? "رجع للإعدادات الأصلية." : "Back to defaults." });
                router.refresh();
              }
            }}
          >
            {ar ? "رجّع الأصلي" : "Reset to defaults"}
          </button>
          <button type="button" className={`${btn} text-muted`} onClick={onDone}>
            {ar ? "اقفل" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Theme Studio (FR-121, RULE-020): pick the active theme and customize any installed theme. */
export function ThemeStudio({ locale, themes }: { locale: Locale; themes: StudioTheme[] }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {themes.map((t) => (
          <li
            key={t.id}
            className={`bg-surface rounded-[var(--radius-card)] border p-4 ${t.active ? "border-primary border-2" : "border-line"} ${open === t.id ? "md:col-span-2" : ""}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-ink text-lg font-black">
                  {ar ? t.manifest.name.ar : t.manifest.name.en}{" "}
                  {t.active && (
                    <span className="bg-primary-soft text-primary ms-1 rounded-full px-2 py-0.5 text-xs font-bold">
                      {ar ? "شغال دلوقتي" : "Active"}
                    </span>
                  )}
                </h2>
                <p className="text-muted mt-1 text-sm">{ar ? t.manifest.description.ar : t.manifest.description.en}</p>
              </div>
            </div>
            {open !== t.id && (
              <div className="mt-3">
                <Preview options={t.options} overrides={t.overrides ?? {}} />
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {!t.active && (
                <button
                  type="button"
                  disabled={!!busy}
                  className={`${btn} bg-primary text-primary-ink`}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        ar
                          ? "الثيم هيتغير لكل الزوار فورًا. متأكد؟"
                          : "This changes the site for every visitor right away. Continue?",
                      )
                    )
                      return;
                    setBusy(t.id);
                    setError(null);
                    const res = await activateThemeAction(t.id);
                    setBusy(null);
                    if (res.ok) router.refresh();
                    else setError(ar ? "ماتغيرش الثيم." : "Couldn't activate the theme.");
                  }}
                >
                  {ar ? "فعّله" : "Activate"}
                </button>
              )}
              {open !== t.id && (
                <button type="button" className={`${btn} border-line text-ink border`} onClick={() => setOpen(t.id)}>
                  {ar ? "خصّص" : "Customize"}
                </button>
              )}
            </div>
            {open === t.id && <Customizer locale={locale} theme={t} onDone={() => setOpen(null)} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
