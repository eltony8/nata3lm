"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import {
  deleteBankItemAction,
  importBankItemsAction,
  saveBankItemAction,
  saveQuestionBankAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import { QuestionBuilderForm, type EditableQuestion } from "./QuestionBuilderForm";
import { CsvImportModal, downloadQuestionTemplate } from "./CsvImportModal";
import type { AvailableCourseOption } from "./QuestionBankListClient";
import { assessmentText } from "./text";

export function QuestionBankDetailClient({
  locale,
  bank,
  linkedCourseIds,
  allCourses,
  items,
}: {
  locale: Locale;
  bank: { id: string; titleAr: string; titleEn: string; descriptionAr: string };
  linkedCourseIds: string[];
  allCourses: AvailableCourseOption[];
  items: EditableQuestion[];
}) {
  const ar = locale === "ar";
  const t = assessmentText(locale);
  const router = useRouter();

  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showCourses, setShowCourses] = useState(false);
  const [courseIds, setCourseIds] = useState<string[]>(linkedCourseIds);
  const [savingCourses, setSavingCourses] = useState(false);

  const toggleCourse = (id: string) => {
    setCourseIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleSaveCourses = async () => {
    setSavingCourses(true);
    const res = await saveQuestionBankAction(
      {
        titleAr: bank.titleAr,
        titleEn: bank.titleEn,
        descriptionAr: bank.descriptionAr,
        courseIds,
      },
      bank.id,
    );
    setSavingCourses(false);
    if (res.ok) {
      setShowCourses(false);
      router.refresh();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-sm">
        <Link href={`/${locale}/teach/question-bank`} className="text-muted hover:text-ink no-underline">
          {ar ? "بنك الأسئلة" : "Question Banks"}
        </Link>
        <span className="text-muted">/</span>
        <span className="text-ink font-bold">{ar ? bank.titleAr : bank.titleEn || bank.titleAr}</span>
      </div>

      <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-ink text-2xl font-black">
            {ar ? bank.titleAr : bank.titleEn || bank.titleAr}
          </h1>
          {bank.descriptionAr && <p className="text-muted mt-1 text-sm">{bank.descriptionAr}</p>}
          <p className="text-muted mt-1 text-xs font-bold">
            {ar
              ? `عدد الأسئلة: ${items.length} · مرتبط بـ ${courseIds.length} مادة`
              : `${items.length} questions · linked to ${courseIds.length} courses`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCourses((v) => !v)}
          className="border-line bg-surface-2 hover:border-primary text-ink min-h-[42px] shrink-0 rounded-xl border px-4 text-xs font-bold"
        >
          🔗 {ar ? "ربط بمواد وجامعات أخرى" : "Link Courses & Universities"}
        </button>
      </div>

      {showCourses && (
        <div className="border-primary bg-surface space-y-3 rounded-[var(--radius-card)] border-2 p-5">
          <p className="text-ink text-sm font-bold">
            {ar ? "اختر المواد المرتبطة بهذا البنك (عبر أي جامعة)" : "Select linked courses across universities"}
          </p>
          <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2">
            {allCourses.map((c) => {
              const checked = courseIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-xs ${
                    checked ? "border-lime bg-lime/15 font-bold" : "border-line bg-surface-2"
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
                    {c.universityNameAr && (
                      <p className="text-muted truncate text-[11px]">{ar ? c.universityNameAr : c.universityNameEn}</p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCourses(false)}
              className="border-line text-ink min-h-[40px] rounded-xl border px-4 text-xs font-bold"
            >
              {ar ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={savingCourses}
              onClick={handleSaveCourses}
              className="bg-lime text-lime-ink min-h-[40px] rounded-xl px-5 text-xs font-extrabold disabled:opacity-50"
            >
              {savingCourses ? (ar ? "جاري الحفظ..." : "Saving...") : ar ? "حفظ الربط" : "Save Links"}
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="bg-primary text-primary-ink min-h-[44px] rounded-xl px-5 text-sm font-bold"
        >
          + {t.addQuestion}
        </button>
        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="bg-lime text-lime-ink min-h-[44px] rounded-xl px-4 text-sm font-extrabold shadow-2xs hover:opacity-90"
        >
          📄 {ar ? "استيراد ملف أسئلة (CSV)" : "Import CSV"}
        </button>
        <button
          type="button"
          onClick={downloadQuestionTemplate}
          className="text-primary min-h-[40px] px-2 text-xs font-bold hover:underline"
        >
          ⬇ {ar ? "تحميل القالب (Template)" : "Download Template"}
        </button>
      </div>

      {editing === "new" && (
        <QuestionBuilderForm
          locale={locale}
          onCancel={() => setEditing(null)}
          onSave={async (payload) => {
            const res = await saveBankItemAction(bank.id, payload);
            if (res.ok) {
              setEditing(null);
              router.refresh();
            }
            return res;
          }}
        />
      )}

      {/* Questions List */}
      {items.length === 0 ? (
        <div className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-10 text-center text-sm">
          {ar
            ? "لا توجد أسئلة في هذا البنك بعد. أضف سؤالاً يدوياً أو استورد ملف CSV."
            : "No questions in this bank yet."}
        </div>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((q, idx) =>
            editing === q.id ? (
              <li key={q.id}>
                <QuestionBuilderForm
                  locale={locale}
                  question={q}
                  onCancel={() => setEditing(null)}
                  onSave={async (payload, qId) => {
                    const res = await saveBankItemAction(bank.id, payload, qId);
                    if (res.ok) {
                      setEditing(null);
                      router.refresh();
                    }
                    return res;
                  }}
                />
              </li>
            ) : (
              <li
                key={q.id}
                className="border-line bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-muted text-xs font-bold">
                    {idx + 1}. {t.types[q.type]} · {t.points}: {q.points}
                  </span>
                  <span className="text-ink text-sm font-bold" dir="ltr">
                    {q.promptEn}
                  </span>
                  {q.promptAr && q.promptAr !== q.promptEn && <span className="text-muted text-xs">{q.promptAr}</span>}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(q.id)}
                    className="border-line text-ink min-h-[38px] rounded-xl border px-3 text-xs font-bold"
                  >
                    {t.editQuestion}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(t.confirmDelete)) return;
                      const res = await deleteBankItemAction(q.id);
                      if (res.ok) router.refresh();
                    }}
                    className="border-line min-h-[38px] rounded-xl border px-3 text-xs font-bold text-rose-700"
                  >
                    {t.deleteQuestion}
                  </button>
                </div>
              </li>
            ),
          )}
        </ol>
      )}

      {showImport && (
        <CsvImportModal
          locale={locale}
          onImport={async (parsedItems) => {
            const res = await importBankItemsAction(bank.id, parsedItems);
            if (res.ok) router.refresh();
            return res;
          }}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}
