"use client";

import { useState } from "react";
import type { Block } from "@shared/lesson-body";
import { codeLanguages, vizNames, labKinds } from "@shared/lesson-body";
import { startUpload, finishUpload } from "@/server/modules/lessons/controller/lessons.controller";
import { InlineEditor } from "./InlineEditor";

export function BlockForm({
  block,
  onChange,
  disabled = false,
}: {
  block: Block;
  onChange: (updated: Block) => void;
  disabled?: boolean;
}) {
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImg(true);
    setImgError(null);
    try {
      const reg = await startUpload({
        purpose: "image",
        name: file.name,
        mime: file.type || "image/png",
        size: file.size,
      });

      if (!reg.ok) throw new Error(`Upload registration failed: ${reg.error}`);
      const { fileId, uploadUrl } = reg.data;

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "image/png" },
        body: file,
      });
      if (!putRes.ok) throw new Error("Storage upload failed");

      const fin = await finishUpload(fileId);
      if (!fin.ok) throw new Error(`Upload confirm failed: ${fin.error}`);

      onChange({
        type: "image",
        fileId,
        altAr: file.name.replace(/\.[^/.]+$/, ""),
        altEn: file.name.replace(/\.[^/.]+$/, ""),
      });
    } catch (err: unknown) {
      setImgError(err instanceof Error ? err.message : "فشل رفع الصورة");
    } finally {
      setIsUploadingImg(false);
    }
  };

  switch (block.type) {
    case "heading":
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="text-muted shrink-0 text-xs font-bold">المستوى:</label>
            <select
              disabled={disabled}
              value={block.level}
              onChange={(e) => onChange({ ...block, level: Number(e.target.value) as 2 | 3 })}
              className="border-line bg-surface text-ink h-8 rounded-lg border px-2 text-xs"
            >
              <option value={2}>عنوان رئيسي H2</option>
              <option value={3}>عنوان فرعي H3</option>
            </select>
          </div>
          <InlineEditor
            disabled={disabled}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
            label="نص العنوان:"
          />
        </div>
      );

    case "paragraph":
      return (
        <InlineEditor
          disabled={disabled}
          value={block.content}
          onChange={(content) => onChange({ ...block, content })}
          label="محتوى الفقرة:"
        />
      );

    case "code":
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-muted text-xs font-bold">لغة البرمجة:</label>
            <select
              disabled={disabled}
              value={block.language}
              onChange={(e) => onChange({ ...block, language: e.target.value as (typeof codeLanguages)[number] })}
              className="border-line bg-surface text-ink h-8 rounded-lg border px-2 font-mono text-xs"
            >
              {codeLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
          <textarea
            disabled={disabled}
            value={block.code}
            onChange={(e) => onChange({ ...block, code: e.target.value })}
            placeholder="اكتب أو الصق الكود البرمجي هنا..."
            rows={5}
            dir="ltr"
            className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-3 font-mono text-xs focus:outline-hidden"
          />
        </div>
      );

    case "math":
      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-muted text-xs font-bold">معادلة KaTeX / LaTeX:</label>
            <label className="text-ink flex cursor-pointer items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                disabled={disabled}
                checked={block.display}
                onChange={(e) => onChange({ ...block, display: e.target.checked })}
                className="text-primary size-4 rounded"
              />
              <span>عرض في سطر مستقل (Display block)</span>
            </label>
          </div>
          <textarea
            disabled={disabled}
            value={block.tex}
            onChange={(e) => onChange({ ...block, tex: e.target.value })}
            placeholder="مثال: \sum_{i=1}^n i = \frac{n(n+1)}{2}"
            rows={3}
            dir="ltr"
            className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-3 font-mono text-xs focus:outline-hidden"
          />
        </div>
      );

    case "callout":
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">النوع:</label>
              <select
                disabled={disabled}
                value={block.variant}
                onChange={(e) => onChange({ ...block, variant: e.target.value as "info" | "tip" | "warning" | "exam" })}
                className="border-line bg-surface text-ink h-8 w-full rounded-lg border px-2 text-xs"
              >
                <option value="info">معلومة (Info)</option>
                <option value="tip">نصيحة (Tip)</option>
                <option value="warning">تحذير (Warning)</option>
                <option value="exam">ملاحظة اختبار (Exam)</option>
              </select>
            </div>
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">عنوان التنبيه (اختياري):</label>
              <input
                type="text"
                disabled={disabled}
                value={block.title || ""}
                onChange={(e) => onChange({ ...block, title: e.target.value || undefined })}
                placeholder="مثال: انتبه للاختبار النهائي"
                className="border-line bg-surface-2 text-ink h-8 w-full rounded-lg border px-2.5 text-xs"
              />
            </div>
          </div>
          <InlineEditor
            disabled={disabled}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
            label="محتوى التنبيه:"
          />
        </div>
      );

    case "check": {
      const q = block.question;

      const updateQuestion = (patch: Partial<typeof q>) => {
        onChange({
          ...block,
          question: { ...q, ...patch },
        });
      };

      const setOptionText = (idx: number, text: string) => {
        const next = [...q.options];
        next[idx] = text;
        updateQuestion({ options: next });
      };

      const addOption = () => {
        if (q.options.length >= 8) return;
        updateQuestion({ options: [...q.options, `خيار ${q.options.length + 1}`] });
      };

      const removeOption = (idx: number) => {
        if (q.options.length <= 2) return;
        const nextOptions = q.options.filter((_, i) => i !== idx);
        // Adjust answers
        const nextAnswer = q.answer.filter((a) => a !== idx).map((a) => (a > idx ? a - 1 : a));
        updateQuestion({ options: nextOptions, answer: nextAnswer.length ? nextAnswer : [0] });
      };

      const toggleAnswer = (idx: number) => {
        if (q.type === "multiple") {
          const next = q.answer.includes(idx) ? q.answer.filter((a) => a !== idx) : [...q.answer, idx];
          updateQuestion({ answer: next.length ? next : [idx] });
        } else {
          updateQuestion({ answer: [idx] });
        }
      };

      return (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-muted shrink-0 text-xs font-bold">نوع السؤال:</label>
            <select
              disabled={disabled}
              value={q.type}
              onChange={(e) => {
                const t = e.target.value as "single" | "multiple" | "truefalse";
                if (t === "truefalse") {
                  updateQuestion({
                    type: t,
                    options: ["صحيح (True)", "خطأ (False)"],
                    answer: [0],
                  });
                } else {
                  updateQuestion({
                    type: t,
                    answer: q.answer.length ? [q.answer[0]] : [0],
                  });
                }
              }}
              className="border-line bg-surface text-ink h-8 rounded-lg border px-2 text-xs"
            >
              <option value="single">اختيار إجابة واحدة (Single Choice)</option>
              <option value="multiple">اختيار من متعدد (Multiple Choice)</option>
              <option value="truefalse">صح أو خطأ (True / False)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">نص السؤال (بالإنجليزية - Prompt EN):</label>
              <textarea
                disabled={disabled}
                value={q.promptEn}
                onChange={(e) => updateQuestion({ promptEn: e.target.value })}
                placeholder="e.g. What is the time complexity of binary search?"
                rows={2}
                dir="ltr"
                className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-lg border p-2 text-xs focus:outline-hidden"
              />
            </div>
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">نص السؤال (بالعربية - Prompt AR):</label>
              <textarea
                disabled={disabled}
                value={q.promptAr}
                onChange={(e) => updateQuestion({ promptAr: e.target.value })}
                placeholder="مثال: ما هو التعقيد الزمني للبحث الثنائي؟"
                rows={2}
                className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-lg border p-2 text-xs focus:outline-hidden"
              />
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-muted text-xs font-bold">خيارات الإجابة (حدد الإجابة الصحيحة بالضغط عليها):</label>
              {q.type !== "truefalse" && q.options.length < 8 && !disabled && (
                <button type="button" onClick={addOption} className="text-primary text-xs font-bold hover:underline">
                  + إضافة خيار
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {q.options.map((opt, idx) => {
                const isCorrect = q.answer.includes(idx);
                return (
                  <div key={idx} className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleAnswer(idx)}
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                        isCorrect
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-line bg-surface text-muted hover:border-ink"
                      }`}
                      title={isCorrect ? "إجابة صحيحة" : "اضغط لتعيينها إجابة صحيحة"}
                    >
                      {String.fromCharCode(65 + idx)}
                    </button>
                    <input
                      type="text"
                      disabled={disabled}
                      value={opt}
                      onChange={(e) => setOptionText(idx, e.target.value)}
                      className={`border-line bg-surface-2 text-ink h-8 flex-1 rounded-lg border px-2.5 text-xs ${
                        isCorrect ? "border-emerald-500 font-bold" : ""
                      }`}
                    />
                    {q.type !== "truefalse" && q.options.length > 2 && !disabled && (
                      <button
                        type="button"
                        onClick={() => removeOption(idx)}
                        className="text-muted size-6 text-sm hover:text-rose-600"
                        title="حذف الخيار"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-muted mb-1 block text-xs font-bold">الشرح والتوضيح بعد الحل (Explanation AR):</label>
            <textarea
              disabled={disabled}
              value={q.explanationAr}
              onChange={(e) => updateQuestion({ explanationAr: e.target.value })}
              placeholder="اكتب التفسير العلمي للإجابة الصحيحة الذي سيظهر للطالب..."
              rows={2}
              className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-lg border p-2 text-xs focus:outline-hidden"
            />
          </div>
        </div>
      );
    }

    case "image":
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              type="file"
              disabled={disabled || isUploadingImg}
              onChange={handleImageFileChange}
              accept="image/*"
              className="text-muted file:border-line file:bg-surface file:text-ink hover:file:bg-surface-2 block text-xs file:me-3 file:rounded-lg file:border file:px-3 file:py-1 file:font-bold"
            />
            {isUploadingImg && <span className="text-muted text-xs">جاري رفع الصورة...</span>}
          </div>
          {imgError && <p className="text-xs font-medium text-rose-600">{imgError}</p>}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">الوصف البديل بالعربية (Alt AR):</label>
              <input
                type="text"
                disabled={disabled}
                value={block.altAr}
                onChange={(e) => onChange({ ...block, altAr: e.target.value })}
                className="border-line bg-surface-2 text-ink h-8 w-full rounded-lg border px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="text-muted mb-1 block text-xs font-bold">الوصف البديل بالإنجليزية (Alt EN):</label>
              <input
                type="text"
                disabled={disabled}
                value={block.altEn}
                onChange={(e) => onChange({ ...block, altEn: e.target.value })}
                dir="ltr"
                className="border-line bg-surface-2 text-ink h-8 w-full rounded-lg border px-2.5 text-xs"
              />
            </div>
          </div>
          <p className="text-muted font-mono text-[11px]">File ID: {block.fileId}</p>
        </div>
      );

    case "list":
      return (
        <div className="space-y-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              disabled={disabled}
              checked={block.ordered}
              onChange={(e) => onChange({ ...block, ordered: e.target.checked })}
              className="text-primary size-4 rounded"
            />
            <span className="text-ink font-semibold">قائمة مرقمة (1, 2, 3)</span>
          </label>

          <div className="space-y-2">
            {block.items.map((item, idx) => (
              <div key={idx} className="border-line bg-surface-2 space-y-1 rounded-xl border p-2">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-muted text-[11px] font-bold">عنصر {idx + 1}</span>
                  {block.items.length > 1 && !disabled && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...block, items: block.items.filter((_, i) => i !== idx) })}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      حذف
                    </button>
                  )}
                </div>
                <InlineEditor
                  disabled={disabled}
                  value={item}
                  onChange={(val) => {
                    const next = [...block.items];
                    next[idx] = val;
                    onChange({ ...block, items: next });
                  }}
                />
              </div>
            ))}

            {!disabled && (
              <button
                type="button"
                onClick={() => onChange({ ...block, items: [...block.items, [{ text: "" }]] })}
                className="text-primary text-xs font-bold hover:underline"
              >
                + إضافة عنصر للقائمة
              </button>
            )}
          </div>
        </div>
      );

    case "html":
      return (
        <div className="space-y-2">
          <label className="text-muted block text-xs font-bold">محتوى HTML معزول (Sandboxed):</label>
          <textarea
            disabled={disabled}
            value={block.html}
            onChange={(e) => onChange({ ...block, html: e.target.value })}
            placeholder="<div>...</div>"
            rows={5}
            dir="ltr"
            className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-3 font-mono text-xs focus:outline-hidden"
          />
        </div>
      );

    case "viz":
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="text-muted shrink-0 text-xs font-bold">اسم التفاعل (Visualization):</label>
            <select
              disabled={disabled}
              value={block.name}
              onChange={(e) => onChange({ ...block, name: e.target.value as (typeof vizNames)[number] })}
              className="border-line bg-surface text-ink h-8 rounded-lg border px-2 font-mono text-xs"
            >
              {vizNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-muted mb-1 block text-xs font-bold">الخصائص (JSON Props):</label>
            <textarea
              disabled={disabled}
              value={JSON.stringify(block.props, null, 2)}
              onChange={(e) => {
                try {
                  const p = JSON.parse(e.target.value);
                  onChange({ ...block, props: p });
                } catch {
                  // user is typing
                }
              }}
              rows={3}
              dir="ltr"
              className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-2 font-mono text-xs focus:outline-hidden"
            />
          </div>
        </div>
      );

    case "lab":
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="text-muted shrink-0 text-xs font-bold">نوع المختبر (Lab Kind):</label>
            <select
              disabled={disabled}
              value={block.kind}
              onChange={(e) => onChange({ ...block, kind: e.target.value as (typeof labKinds)[number] })}
              className="border-line bg-surface text-ink h-8 rounded-lg border px-2 font-mono text-xs"
            >
              {labKinds.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-muted mb-1 block text-xs font-bold">الإعدادات (JSON Config):</label>
            <textarea
              disabled={disabled}
              value={JSON.stringify(block.config, null, 2)}
              onChange={(e) => {
                try {
                  const c = JSON.parse(e.target.value);
                  onChange({ ...block, config: c });
                } catch {
                  // typing
                }
              }}
              rows={3}
              dir="ltr"
              className="border-line bg-surface-2 text-ink focus:border-primary w-full rounded-xl border p-2 font-mono text-xs focus:outline-hidden"
            />
          </div>
        </div>
      );

    case "tabs":
      return (
        <div className="space-y-3">
          <span className="text-muted block text-xs font-bold">التبويبات ({block.tabs.length}):</span>
          <div className="space-y-2">
            {block.tabs.map((tab, idx) => (
              <div key={idx} className="border-line bg-surface-2 space-y-2 rounded-xl border p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    disabled={disabled}
                    value={tab.label}
                    onChange={(e) => {
                      const next = [...block.tabs];
                      next[idx] = { ...tab, label: e.target.value };
                      onChange({ ...block, tabs: next });
                    }}
                    placeholder={`عنوان التبويب ${idx + 1}`}
                    className="border-line bg-surface text-ink h-8 flex-1 rounded-lg border px-2 text-xs font-bold"
                  />
                  {block.tabs.length > 2 && !disabled && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...block, tabs: block.tabs.filter((_, i) => i !== idx) })}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "steps":
      return (
        <div className="space-y-3">
          <span className="text-muted block text-xs font-bold">الخطوات المتسلسلة ({block.steps.length}):</span>
          <div className="space-y-2">
            {block.steps.map((step, idx) => (
              <div key={idx} className="border-line bg-surface-2 space-y-2 rounded-xl border p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    disabled={disabled}
                    value={step.title}
                    onChange={(e) => {
                      const next = [...block.steps];
                      next[idx] = { ...step, title: e.target.value };
                      onChange({ ...block, steps: next });
                    }}
                    placeholder={`عنوان الخطوة ${idx + 1}`}
                    className="border-line bg-surface text-ink h-8 flex-1 rounded-lg border px-2 text-xs font-bold"
                  />
                  {block.steps.length > 2 && !disabled && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...block, steps: block.steps.filter((_, i) => i !== idx) })}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "video":
      return (
        <div className="text-muted text-xs">
          يتم إدارة الفيديو الرئيسي للدرس من قسم &ldquo;فيديو الدرس&rdquo; بالأعلى.
        </div>
      );

    default:
      return null;
  }
}
