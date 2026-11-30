"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import {
  deleteQuestionBankAction,
  saveQuestionBankAction,
} from "@/server/modules/assessments/controller/assessments.controller";

export type AvailableCourseOption = {
  id: string;
  titleAr: string;
  titleEn: string;
  universityNameAr: string | null;
  universityNameEn: string | null;
};

export type BankSummary = {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  itemCount: number;
  courses: {
    courseId: string;
    titleAr: string;
    titleEn: string;
    universityNameAr: string | null;
    universityNameEn: string | null;
  }[];
};

export function QuestionBankListClient({
  locale,
  banks,
  courses,
}: {
  locale: Locale;
  banks: BankSummary[];
  courses: AvailableCourseOption[];
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCourse = (id: string) => {
    setSelectedCourses((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim()) {
      setError(ar ? "يرجى إدخال اسم بنك الأسئلة" : "Enter bank title");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await saveQuestionBankAction({
      titleAr: titleAr.trim(),
      titleEn: titleEn.trim(),
      descriptionAr: descriptionAr.trim(),
      courseIds: selectedCourses,
    });
    setBusy(false);
    if (!res.ok) {
      setError(ar ? `تعذر إنشاء البنك: ${res.error}` : `Failed: ${res.error}`);
      return;
    }
    router.push(`/${locale}/teach/question-bank/${res.data.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-ink text-2xl font-black sm:text-3xl">
            {ar ? "بنك الأسئلة" : "Question Banks"}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {ar
              ? "أنشئ بنوك أسئلة واربطها بأكثر من مادة في أكثر من جامعة، واستخدمها مباشرة في الكويزات والاختبارات."
              : "Create reusable question banks, link them to multiple courses across universities, and pick from them in quizzes & exams."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="bg-lime text-lime-ink inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-5 text-sm font-extrabold shadow-xs hover:opacity-90"
        >
          {creating ? (ar ? "إلغاء" : "Cancel") : `+ ${ar ? "بنك أسئلة جديد" : "New Question Bank"}`}
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="border-primary bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border-2 p-5 shadow-xs"
        >
          <h2 className="font-display text-ink text-base font-bold">
            {ar ? "إنشاء بنك أسئلة جديد" : "Create Question Bank"}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-ink font-bold">{ar ? "اسم البنك (عربي)" : "Bank Title (Arabic)"} *</span>
              <input
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="مثال: بنك أسئلة تراكيب البيانات"
                className="border-line bg-surface-2 text-ink min-h-[44px] rounded-xl border px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-ink font-bold">{ar ? "الاسم بالإنجليزي (اختياري)" : "Title (English)"}</span>
              <input
                type="text"
                dir="ltr"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Data Structures Question Bank"
                className="border-line bg-surface-2 text-ink min-h-[44px] rounded-xl border px-3 text-sm"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-ink font-bold">{ar ? "وصف مختصر" : "Description"}</span>
            <input
              type="text"
              value={descriptionAr}
              onChange={(e) => setDescriptionAr(e.target.value)}
              placeholder={ar ? "ملاحظات أو نطاق الأسئلة..." : "Notes or scope..."}
              className="border-line bg-surface-2 text-ink min-h-[44px] rounded-xl border px-3 text-sm"
            />
          </label>

          {/* Multi-course / multi-university selector */}
          <div className="space-y-2">
            <p className="text-ink text-sm font-bold">
              {ar
                ? "ربط البنك بالمواد (يمكن اختيار أكثر من مادة في أكثر من جامعة)"
                : "Link to courses (multi-university)"}
            </p>
            {courses.length === 0 ? (
              <p className="text-muted text-xs">{ar ? "لا توجد مواد منشأة بعد." : "No courses yet."}</p>
            ) : (
              <div className="border-line bg-surface-2/60 grid max-h-56 gap-2 overflow-y-auto rounded-xl border p-3 sm:grid-cols-2">
                {courses.map((c) => {
                  const checked = selectedCourses.includes(c.id);
                  const uni = ar ? c.universityNameAr : c.universityNameEn;
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                        checked ? "border-lime bg-lime/15 font-bold" : "border-line bg-surface"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCourse(c.id)}
                        className="size-4 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-ink truncate font-bold">{ar ? c.titleAr : c.titleEn}</p>
                        {uni && <p className="text-muted truncate text-[11px]">{uni}</p>}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs font-bold text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={busy}
              className="bg-primary text-primary-ink min-h-[44px] rounded-xl px-6 text-sm font-bold disabled:opacity-50"
            >
              {busy ? (ar ? "جاري الإنشاء..." : "Creating...") : ar ? "إنشاء البنك وإضافة الأسئلة" : "Create Bank"}
            </button>
          </div>
        </form>
      )}

      {banks.length === 0 ? (
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-10 text-center">
          <p className="text-ink text-base font-bold">{ar ? "لا توجد بنوك أسئلة بعد" : "No question banks yet"}</p>
          <p className="text-muted mt-1 text-xs">
            {ar
              ? "اضغط «بنك أسئلة جديد» لإنشاء أول بنك أسئلة واستيراد أسئلتك من ملف CSV أو إضافتها يدوياً."
              : "Click New Question Bank to start building reusable questions."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {banks.map((b) => (
            <div
              key={b.id}
              className="border-line bg-surface flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/${locale}/teach/question-bank/${b.id}`}
                    className="font-display text-ink hover:text-primary text-lg font-bold no-underline"
                  >
                    {ar ? b.titleAr : b.titleEn || b.titleAr}
                  </Link>
                  <span className="bg-lime text-lime-ink shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold">
                    {b.itemCount} {ar ? "سؤال" : "Q"}
                  </span>
                </div>
                {b.descriptionAr && <p className="text-muted text-xs">{b.descriptionAr}</p>}
                {b.courses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {b.courses.map((c) => (
                      <span
                        key={c.courseId}
                        className="bg-surface-2 text-ink border-line rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
                      >
                        {ar ? c.titleAr : c.titleEn}
                        {c.universityNameAr ? ` · ${ar ? c.universityNameAr : c.universityNameEn}` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-line flex items-center justify-between gap-2 border-t pt-3">
                <Link
                  href={`/${locale}/teach/question-bank/${b.id}`}
                  className="bg-primary-soft text-primary hover:bg-primary hover:text-primary-ink inline-flex min-h-[38px] items-center rounded-xl px-3.5 text-xs font-bold no-underline transition-colors"
                >
                  {ar ? "إدارة الأسئلة والربط" : "Manage Questions"}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(ar ? "حذف بنك الأسئلة بالكامل؟" : "Delete this bank?")) return;
                    const res = await deleteQuestionBankAction(b.id);
                    if (res.ok) router.refresh();
                  }}
                  className="text-muted text-xs font-bold hover:text-rose-700"
                >
                  {ar ? "حذف" : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
