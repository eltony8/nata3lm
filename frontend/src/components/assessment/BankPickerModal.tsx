"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@shared/i18n";
import {
  addBankItemsToAssessmentAction,
  listMyQuestionBanksAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import { assessmentText } from "./text";
import type { QuestionType } from "@shared/quiz";

type BankData = {
  id: string;
  titleAr: string;
  titleEn: string;
  courses: {
    courseId: string;
    titleAr: string;
    titleEn: string;
    universityNameAr: string | null;
    universityNameEn: string | null;
  }[];
  items: {
    id: string;
    type: QuestionType;
    promptEn: string;
    promptAr: string;
    points: number;
  }[];
};

export function BankPickerModal({
  locale,
  assessmentId,
  onAdded,
  onClose,
}: {
  locale: Locale;
  assessmentId: string;
  onAdded: () => void;
  onClose: () => void;
}) {
  const ar = locale === "ar";
  const t = assessmentText(locale);
  const [banks, setBanks] = useState<BankData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBankId, setSelectedBankId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await listMyQuestionBanksAction();
      setLoading(false);
      if (res.ok) setBanks(res.data as unknown as BankData[]);
      else setError(ar ? "تعذر تحميل بنوك الأسئلة" : "Failed to load question banks");
    })();
  }, [ar]);

  const visibleBanks = selectedBankId === "all" ? banks : banks.filter((b) => b.id === selectedBankId);
  const filteredItems = visibleBanks.flatMap((b) =>
    b.items
      .filter((it) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return it.promptEn.toLowerCase().includes(q) || it.promptAr.toLowerCase().includes(q);
      })
      .map((it) => ({ ...it, bankTitle: ar ? b.titleAr : b.titleEn || b.titleAr })),
  );

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdd = async () => {
    if (selectedIds.size === 0) return;
    setBusy(true);
    setError(null);
    const res = await addBankItemsToAssessmentAction(assessmentId, [...selectedIds]);
    setBusy(false);
    if (!res.ok) {
      setError(ar ? `تعذر إضافة الأسئلة: ${res.error}` : `Failed: ${res.error}`);
      return;
    }
    onAdded();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="border-line bg-surface flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 rounded-2xl border p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-lg font-black">
              {ar ? "اختيار أسئلة من بنك الأسئلة" : "Pick Questions from Question Bank"}
            </h2>
            <p className="text-muted mt-1 text-xs">
              {ar
                ? "اختر بنك الأسئلة أو ابحث عن الأسئلة لإضافتها مباشرة للاختبار بدون إعادة كتابة."
                : "Filter your question banks and check questions to add to this assessment."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ar ? "إغلاق" : "Close"}
            className="text-muted hover:text-ink inline-flex size-9 items-center justify-center rounded-lg text-lg font-bold"
          >
            ×
          </button>
        </div>

        {/* Filters */}
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={selectedBankId}
            onChange={(e) => setSelectedBankId(e.target.value)}
            className="border-line bg-surface-2 text-ink min-h-[42px] rounded-xl border px-3 text-xs font-bold"
          >
            <option value="all">{ar ? "كل بنوك الأسئلة" : "All Question Banks"}</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {ar ? b.titleAr : b.titleEn || b.titleAr} ({b.items.length})
              </option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? "ابحث في نص السؤال..." : "Search question prompt..."}
            className="border-line bg-surface-2 text-ink min-h-[42px] rounded-xl border px-3 text-xs"
          />
        </div>

        {/* Items List */}
        <div className="border-line bg-surface-2/40 flex-1 space-y-2 overflow-y-auto rounded-xl border p-3">
          {loading ? (
            <p className="text-muted py-8 text-center text-xs">{ar ? "جاري تحميل بنوك الأسئلة..." : "Loading..."}</p>
          ) : banks.length === 0 ? (
            <p className="text-muted py-8 text-center text-xs">
              {ar
                ? "لا توجد بنوك أسئلة بعد. أنشئ بنك أسئلة من قسم «بنك الأسئلة» في القائمة الجانبية."
                : "No question banks yet."}
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="text-muted py-8 text-center text-xs">
              {ar ? "لا توجد أسئلة مطابقة للبحث." : "No matching questions."}
            </p>
          ) : (
            filteredItems.map((it) => {
              const checked = selectedIds.has(it.id);
              return (
                <label
                  key={it.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    checked ? "border-lime bg-lime/15" : "border-line bg-surface hover:border-primary/40"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(it.id)}
                    className="mt-1 size-4 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="bg-primary-soft text-primary rounded-full px-2 py-0.5 font-bold">
                        {t.types[it.type]}
                      </span>
                      <span className="text-muted font-bold">{it.bankTitle}</span>
                      <span className="text-muted">
                        · {it.points} {t.points}
                      </span>
                    </div>
                    <p className="text-ink mt-1 text-sm font-bold" dir="ltr">
                      {it.promptEn}
                    </p>
                    {it.promptAr && it.promptAr !== it.promptEn && (
                      <p className="text-muted mt-0.5 text-xs">{it.promptAr}</p>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {error && (
          <p role="alert" className="text-xs font-bold text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (selectedIds.size === filteredItems.length) setSelectedIds(new Set());
              else setSelectedIds(new Set(filteredItems.map((i) => i.id)));
            }}
            className="text-primary text-xs font-bold hover:underline"
          >
            {selectedIds.size === filteredItems.length && filteredItems.length > 0
              ? ar
                ? "إلغاء تحديد الكل"
                : "Deselect all"
              : ar
                ? `تحديد الكل (${filteredItems.length})`
                : `Select all (${filteredItems.length})`}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="border-line text-ink min-h-[42px] rounded-xl border px-4 text-xs font-bold"
            >
              {ar ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={busy || selectedIds.size === 0}
              onClick={handleAdd}
              className="bg-lime text-lime-ink min-h-[42px] rounded-xl px-5 text-xs font-extrabold disabled:opacity-50"
            >
              {busy
                ? ar
                  ? "جاري الإضافة..."
                  : "Adding..."
                : ar
                  ? `إضافة المحدد (${selectedIds.size})`
                  : `Add Selected (${selectedIds.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
