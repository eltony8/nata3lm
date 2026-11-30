"use client";

import { useState } from "react";
import type { Locale } from "@shared/i18n";
import { generateQuestionExcelTemplate, parseQuestionCsv, type ParsedQuestionImport } from "@shared/question-template";
import type { ActionResult } from "@/server/common/action-result";

export function downloadQuestionTemplate() {
  const xml = generateQuestionExcelTemplate();
  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nata3lm-questions-template.xls";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function CsvImportModal({
  locale,
  onImport,
  onClose,
}: {
  locale: Locale;
  onImport: (items: ParsedQuestionImport["items"]) => Promise<ActionResult<{ count: number }>>;
  onClose: () => void;
}) {
  const ar = locale === "ar";
  const [parsed, setParsed] = useState<ParsedQuestionImport | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setFileName(file.name);
    const text = await file.text();
    const result = parseQuestionCsv(text);
    setParsed(result);
  };

  const handleConfirm = async () => {
    if (!parsed || parsed.items.length === 0) return;
    setBusy(true);
    setError(null);
    const res = await onImport(parsed.items);
    setBusy(false);
    if (!res.ok) {
      setError(ar ? `تعذر استيراد الأسئلة: ${res.error}` : `Import failed: ${res.error}`);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="border-line bg-surface flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl border p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-lg font-black">
              {ar ? "استيراد ملف أسئلة (CSV / Excel)" : "Import Questions from File (CSV / Excel)"}
            </h2>
            <p className="text-muted mt-1 text-xs">
              {ar
                ? "حمّل القالب الجاهز، املأ الأسئلة في Excel أو Google Sheets واحفظه بصيغة CSV UTF-8 ثم ارفعه هنا."
                : "Download the template, fill questions in Excel/Sheets as CSV UTF-8, and upload it here."}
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

        <div className="border-line bg-surface-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5">
          <div className="text-xs">
            <p className="text-ink font-bold">
              {ar ? "1. حمّل ملف القالب المنظم (Excel)" : "1. Download Formatted Excel Template"}
            </p>
            <p className="text-muted">
              {ar
                ? "جدول منسّق بأعمدة مستقلة لكل اختيار + ورقة تعليمات، يفتح مباشرة في Excel."
                : "Formatted spreadsheet with separate option columns + Guide tab."}
            </p>
          </div>
          <button
            type="button"
            onClick={downloadQuestionTemplate}
            className="bg-lime text-lime-ink inline-flex min-h-[40px] items-center rounded-xl px-4 text-xs font-extrabold shadow-2xs hover:opacity-90"
          >
            ⬇ {ar ? "تحميل قالب Excel" : "Download Excel Template"}
          </button>
        </div>

        <label className="border-line bg-surface-2/50 hover:border-primary flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors">
          <span className="text-ink text-sm font-bold">
            {fileName
              ? fileName
              : ar
                ? "2. اختر ملف القالب (.xls أو .csv) للاستيراد"
                : "2. Choose template file (.xls or .csv)"}
          </span>
          <span className="text-muted text-xs">
            {ar ? "يدعم استيراد حتى 200 سؤال في المرة الواحدة كاسئلة منفصلة" : "Supports up to 200 questions per file"}
          </span>
          <input
            type="file"
            accept=".xls,.csv,.tsv,text/csv,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </label>

        {parsed && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="bg-lime text-lime-ink rounded-full px-3 py-1">
                {ar ? `أسئلة صالحة: ${parsed.items.length}` : `Valid questions: ${parsed.items.length}`}
              </span>
              {parsed.errors.length > 0 && (
                <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800">
                  {ar ? `أسطر بها أخطاء: ${parsed.errors.length}` : `Rows with errors: ${parsed.errors.length}`}
                </span>
              )}
            </div>

            {parsed.errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {parsed.errors.map((err, i) => (
                  <p key={i}>
                    {ar ? `سطر ${err.row}:` : `Row ${err.row}:`} {err.message}
                  </p>
                ))}
              </div>
            )}

            {parsed.items.length > 0 && (
              <div className="border-line bg-surface-2 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border p-3 text-xs">
                {parsed.items.slice(0, 15).map((item, idx) => (
                  <div
                    key={idx}
                    className="border-line bg-surface flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                  >
                    <span className="text-ink truncate font-bold">
                      {idx + 1}. {item.promptEn}
                    </span>
                    <span className="text-muted shrink-0 font-mono text-[11px]">{item.type}</span>
                  </div>
                ))}
                {parsed.items.length > 15 && (
                  <p className="text-muted text-center text-[11px]">
                    {ar ? `... و ${parsed.items.length - 15} سؤال آخر` : `... and ${parsed.items.length - 15} more`}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs font-bold text-rose-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="border-line text-ink min-h-[42px] rounded-xl border px-4 text-xs font-bold"
          >
            {ar ? "إلغاء" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={busy || !parsed || parsed.items.length === 0}
            onClick={handleConfirm}
            className="bg-primary text-primary-ink min-h-[42px] rounded-xl px-5 text-xs font-extrabold disabled:opacity-50"
          >
            {busy
              ? ar
                ? "جاري الاستيراد..."
                : "Importing..."
              : ar
                ? `استيراد ${parsed?.items.length ?? 0} سؤال`
                : `Import ${parsed?.items.length ?? 0} questions`}
          </button>
        </div>
      </div>
    </div>
  );
}
