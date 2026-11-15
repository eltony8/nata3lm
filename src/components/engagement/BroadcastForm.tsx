"use client";

import { useState } from "react";
import { broadcast } from "@/server/modules/engagement/controller/engagement.controller";

type Option = { id: string; name: string };

/** Announcement to everyone, one course's students or one university's students (FR-106). */
export function BroadcastForm({
  locale,
  courses,
  universities,
}: {
  locale: string;
  courses: Option[];
  universities: Option[];
}) {
  const ar = locale === "ar";
  const [type, setType] = useState<"all" | "course" | "university">("course");
  const [confirming, setConfirming] = useState<FormData | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const input =
    "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm";

  const audienceName = (f: FormData) =>
    type === "all"
      ? ar
        ? "كل الطلاب"
        : "all students"
      : type === "course"
        ? courses.find((c) => c.id === f.get("courseId"))?.name
        : universities.find((u) => u.id === f.get("universityId"))?.name;

  const send = async (f: FormData) => {
    setBusy(true);
    setResult(null);
    const audience =
      type === "all"
        ? { type }
        : type === "course"
          ? { type, courseId: String(f.get("courseId")) }
          : { type, universityId: String(f.get("universityId")) };
    const link = String(f.get("link") ?? "").trim();
    const res = await broadcast({
      audience,
      titleAr: String(f.get("titleAr")),
      titleEn: String(f.get("titleEn")),
      bodyAr: String(f.get("bodyAr")),
      bodyEn: String(f.get("bodyEn")),
      link: link || null,
    });
    setBusy(false);
    setConfirming(null);
    setResult(
      res.ok
        ? { ok: true, text: ar ? `اتبعت لـ ${res.data.recipients}` : `Sent to ${res.data.recipients}` }
        : {
            ok: false,
            text: ar
              ? "ماتبعتش: راجع الحقول (اللينك لازم يبدأ بـ /)."
              : "Not sent: check the fields (link must start with /).",
          },
    );
  };

  return (
    <form
      className="border-line bg-surface grid gap-4 rounded-[var(--radius-card)] border p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setConfirming(new FormData(e.currentTarget));
      }}
    >
      <fieldset className="flex flex-wrap gap-4 text-sm sm:col-span-2">
        <legend className="text-ink mb-2 font-bold">{ar ? "لمين" : "Audience"}</legend>
        {(["course", "university", "all"] as const).map((t) => (
          <label key={t} className="flex min-h-[40px] items-center gap-2">
            <input type="radio" name="type" checked={type === t} onChange={() => setType(t)} className="size-4" />
            {t === "all"
              ? ar
                ? "كل الطلاب"
                : "Everyone"
              : t === "course"
                ? ar
                  ? "طلاب مادة"
                  : "A course"
                : ar
                  ? "طلاب جامعة"
                  : "A university"}
          </label>
        ))}
      </fieldset>
      {type === "course" && (
        <label className="flex flex-col gap-1 text-sm font-bold sm:col-span-2">
          {ar ? "المادة" : "Course"}
          <select name="courseId" required className={input}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {type === "university" && (
        <label className="flex flex-col gap-1 text-sm font-bold sm:col-span-2">
          {ar ? "الجامعة" : "University"}
          <select name="universityId" required className={input}>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "العنوان بالعربي" : "Title (Arabic)"}
        <input name="titleAr" required maxLength={200} className={input} dir="rtl" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "العنوان بالإنجليزي" : "Title (English)"}
        <input name="titleEn" required maxLength={200} className={input} dir="ltr" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "الرسالة بالعربي" : "Message (Arabic)"}
        <textarea name="bodyAr" rows={3} maxLength={2000} className={`${input} py-2`} dir="rtl" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {ar ? "الرسالة بالإنجليزي" : "Message (English)"}
        <textarea name="bodyEn" rows={3} maxLength={2000} className={`${input} py-2`} dir="ltr" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold sm:col-span-2">
        {ar ? "لينك جوه الموقع (اختياري، زي /courses/...)" : "Link inside the site (optional, e.g. /courses/...)"}
        <input name="link" pattern="/.*" maxLength={300} className={input} dir="ltr" />
      </label>
      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={`text-sm font-bold sm:col-span-2 ${result.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}
        >
          {result.text}
        </p>
      )}
      <button
        type="submit"
        className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold sm:col-span-2 sm:justify-self-start"
      >
        {ar ? "ابعت" : "Send"}
      </button>

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bc-confirm"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
        >
          <div className="bg-surface w-full max-w-sm rounded-[var(--radius-card)] p-6 shadow-xl">
            <p id="bc-confirm" className="text-ink font-bold">
              {ar
                ? `هيتبعت لـ: ${audienceName(confirming)}. متأكد؟`
                : `This goes to: ${audienceName(confirming)}. Send?`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(null)}
                className="border-line text-ink min-h-[44px] rounded-[var(--radius-control)] border px-4 text-sm font-bold"
              >
                {ar ? "رجوع" : "Back"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => send(confirming)}
                className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-4 text-sm font-bold disabled:opacity-60"
              >
                {ar ? "أيوه، ابعت" : "Yes, send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
