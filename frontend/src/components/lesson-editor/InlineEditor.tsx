"use client";

import { useState } from "react";
import type { z } from "zod";
import type { inlineSchema } from "@shared/lesson-body";

export type Inline = z.infer<typeof inlineSchema>;

export function InlineEditor({
  value,
  onChange,
  disabled = false,
  label,
}: {
  value: Inline[];
  onChange: (val: Inline[]) => void;
  disabled?: boolean;
  label?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const safeValue = value && value.length > 0 ? value : [{ text: "" }];

  const updateSegment = (idx: number, patch: Partial<Inline>) => {
    const updated = safeValue.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onChange(updated);
  };

  const addSegment = () => {
    const updated = [...safeValue, { text: "" }];
    onChange(updated);
    setActiveIdx(updated.length - 1);
  };

  const removeSegment = (idx: number) => {
    if (safeValue.length <= 1) {
      onChange([{ text: "" }]);
      setActiveIdx(0);
      return;
    }
    const updated = safeValue.filter((_, i) => i !== idx);
    onChange(updated);
    setActiveIdx(Math.max(0, idx - 1));
  };

  const current = safeValue[activeIdx] || safeValue[0];

  return (
    <div className="space-y-2">
      {label && <label className="text-muted block text-xs font-bold">{label}</label>}

      {/* Segments Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1">
        {safeValue.map((seg, idx) => (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            onClick={() => setActiveIdx(idx)}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors ${
              idx === activeIdx
                ? "border-primary bg-primary text-primary-ink font-bold shadow-2xs"
                : "border-line bg-surface text-ink hover:bg-surface-2"
            }`}
          >
            <span className="max-w-[120px] truncate">{seg.text || `[جزء ${idx + 1}]`}</span>
            {seg.bold && <span className="text-[10px] font-black opacity-80">B</span>}
            {seg.code && <span className="font-mono text-[10px] opacity-80">`</span>}
            {seg.ltr && <span className="text-[10px] opacity-80">LTR</span>}
          </button>
        ))}
        {!disabled && (
          <button
            type="button"
            onClick={addSegment}
            className="border-line bg-surface text-primary hover:bg-surface-2 inline-flex min-h-[30px] items-center rounded-lg border border-dashed px-2.5 text-xs font-bold"
          >
            + إضافة نص
          </button>
        )}
      </div>

      {/* Toolbar for current segment */}
      <div className="border-line bg-surface space-y-3 rounded-xl border p-3 shadow-2xs">
        <div className="border-line flex flex-wrap items-center gap-1.5 border-b pb-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => updateSegment(activeIdx, { bold: !current.bold })}
            className={`size-7 rounded border text-xs font-black transition-colors ${
              current.bold ? "border-primary bg-primary text-primary-ink" : "border-line text-ink hover:bg-surface-2"
            }`}
            title="عريض (Bold)"
          >
            B
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => updateSegment(activeIdx, { italic: !current.italic })}
            className={`size-7 rounded border font-serif text-xs italic transition-colors ${
              current.italic ? "border-primary bg-primary text-primary-ink" : "border-line text-ink hover:bg-surface-2"
            }`}
            title="مائل (Italic)"
          >
            I
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => updateSegment(activeIdx, { code: !current.code })}
            className={`size-7 rounded border font-mono text-xs font-bold transition-colors ${
              current.code ? "border-primary bg-primary text-primary-ink" : "border-line text-ink hover:bg-surface-2"
            }`}
            title="كود مضمن (Code)"
          >
            &lt;/&gt;
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => updateSegment(activeIdx, { ltr: !current.ltr })}
            className={`rounded border px-2 py-1 text-[11px] font-bold transition-colors ${
              current.ltr ? "border-primary bg-primary text-primary-ink" : "border-line text-ink hover:bg-surface-2"
            }`}
            title="اتجاه إنجليزي (LTR)"
          >
            LTR
          </button>

          {safeValue.length > 1 && !disabled && (
            <button
              type="button"
              onClick={() => removeSegment(activeIdx)}
              className="ms-auto rounded px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              حذف الجزء
            </button>
          )}
        </div>

        <textarea
          disabled={disabled}
          value={current.text || ""}
          onChange={(e) => updateSegment(activeIdx, { text: e.target.value })}
          placeholder="اكتب محتوى هذا الجزء هنا..."
          rows={2}
          className="border-line bg-surface-2 text-ink placeholder:text-muted focus:border-primary w-full rounded-lg border p-2 text-xs focus:outline-hidden"
        />

        <div className="flex items-center gap-2">
          <label className="text-muted shrink-0 text-[11px] font-semibold">رابط (اختياري):</label>
          <input
            type="text"
            disabled={disabled}
            dir="ltr"
            value={current.href || ""}
            onChange={(e) => updateSegment(activeIdx, { href: e.target.value ? e.target.value : undefined })}
            placeholder="https://... أو /ar/..."
            className="border-line bg-surface-2 text-ink placeholder:text-muted focus:border-primary h-7 flex-1 rounded border px-2 text-[11px] focus:outline-hidden"
          />
        </div>
      </div>
    </div>
  );
}
