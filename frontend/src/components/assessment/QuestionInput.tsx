"use client";

import { useId, useState } from "react";
import type { Locale } from "@shared/i18n";
import { seededShuffle } from "@shared/quiz";
import { finishUpload, startUpload } from "@/server/modules/lessons/controller/lessons.controller";
import { assessmentText } from "./text";

export type StudentQuestion = {
  id: string;
  type: "single" | "multiple" | "truefalse" | "order" | "match" | "fill" | "essay";
  promptEn: string;
  promptAr: string;
  data: unknown;
  points: number;
};

type Props = {
  question: StudentQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
  locale: Locale;
  disabled?: boolean;
};

const box =
  "border-line bg-surface flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-surface-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary";

/**
 * One question's answer input with real form controls (labels, fieldsets), shaped exactly like
 * the server expects (`src/lib/quiz.ts` responseSchemas). English prompt first, Arabic meaning under it.
 */
export function QuestionInput({ question, value, onChange, locale, disabled }: Props) {
  const t = assessmentText(locale);
  const name = useId();
  const data = (question.data ?? {}) as Record<string, string[] | string>;

  const prompt = (
    <legend className="mb-4 w-full">
      <span className="text-ink block text-lg leading-relaxed font-bold" dir="ltr" lang="en">
        {question.promptEn}
      </span>
      <span className="text-muted mt-1 block text-sm" lang="ar" dir="rtl">
        {question.promptAr}
      </span>
    </legend>
  );

  switch (question.type) {
    case "single": {
      const options = (data.options as string[]) ?? [];
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-2">
          {prompt}
          {options.map((opt, i) => (
            <label key={i} className={box} dir="ltr">
              <input
                type="radio"
                name={name}
                checked={value === i}
                onChange={() => onChange(i)}
                className="size-4 accent-[var(--color-primary)]"
              />
              <span>{opt}</span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "multiple": {
      const options = (data.options as string[]) ?? [];
      const picked = Array.isArray(value) ? (value as number[]) : [];
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-2">
          {prompt}
          {options.map((opt, i) => (
            <label key={i} className={box} dir="ltr">
              <input
                type="checkbox"
                checked={picked.includes(i)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...picked, i].sort((a, b) => a - b) : picked.filter((x) => x !== i))
                }
                className="size-4 accent-[var(--color-primary)]"
              />
              <span>{opt}</span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "truefalse":
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-2">
          {prompt}
          <div className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <label key={String(v)} className={box}>
                <input
                  type="radio"
                  name={name}
                  checked={value === v}
                  onChange={() => onChange(v)}
                  className="size-4 accent-[var(--color-primary)]"
                />
                <span>{v ? t.trueLabel : t.falseLabel}</span>
              </label>
            ))}
          </div>
        </fieldset>
      );
    case "order": {
      const items = (data.items as string[]) ?? [];
      // Start from a stable shuffle so the correct order isn't given away.
      const current =
        Array.isArray(value) && value.length === items.length
          ? (value as number[])
          : seededShuffle(
              items.map((_, i) => i),
              question.id,
            );
      const move = (from: number, to: number) => {
        const next = [...current];
        [next[from], next[to]] = [next[to], next[from]];
        onChange(next);
      };
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-2">
          {prompt}
          <ol className="flex flex-col gap-2" dir="ltr">
            {current.map((itemIndex, pos) => (
              <li
                key={itemIndex}
                className="border-line bg-surface flex items-center gap-2 rounded-[var(--radius-control)] border p-2 ps-4 text-sm"
              >
                <span className="text-muted w-6 font-bold">{pos + 1}.</span>
                <span className="flex-1">{items[itemIndex]}</span>
                <button
                  type="button"
                  onClick={() => move(pos, pos - 1)}
                  disabled={pos === 0}
                  aria-label={`${t.moveUp}: ${items[itemIndex]}`}
                  className="border-line hover:bg-surface-2 min-h-[40px] min-w-[40px] rounded-[var(--radius-control)] border disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(pos, pos + 1)}
                  disabled={pos === current.length - 1}
                  aria-label={`${t.moveDown}: ${items[itemIndex]}`}
                  className="border-line hover:bg-surface-2 min-h-[40px] min-w-[40px] rounded-[var(--radius-control)] border disabled:opacity-30"
                >
                  ↓
                </button>
              </li>
            ))}
          </ol>
        </fieldset>
      );
    }
    case "match": {
      const left = (data.left as string[]) ?? [];
      const right = (data.right as string[]) ?? [];
      const picked = Array.isArray(value) ? (value as number[]) : left.map(() => -1);
      // Show the right column in a stable shuffled order inside each select.
      const rightOrder = seededShuffle(
        right.map((_, i) => i),
        `${question.id}-r`,
      );
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-3">
          {prompt}
          {left.map((item, i) => {
            const id = `${name}-${i}`;
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-2 sm:items-center" dir="ltr">
                <label htmlFor={id} className="text-ink text-sm font-medium">
                  {item}
                </label>
                <select
                  id={id}
                  value={picked[i] ?? -1}
                  onChange={(e) => {
                    const next = left.map((_, k) => picked[k] ?? -1);
                    next[i] = Number(e.target.value);
                    onChange(next);
                  }}
                  className="border-line bg-surface text-ink min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm"
                >
                  <option value={-1}>{t.choose}</option>
                  {rightOrder.map((r) => (
                    <option key={r} value={r}>
                      {right[r]}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </fieldset>
      );
    }
    case "fill": {
      const template = String(data.template ?? "");
      const [before, after] = template.split("___");
      const id = `${name}-fill`;
      return (
        <fieldset disabled={disabled} className="flex flex-col gap-3">
          {prompt}
          <p className="text-ink text-base leading-loose" dir="ltr">
            {before}
            <span className="text-primary font-bold">_____</span>
            {after}
          </p>
          <label htmlFor={id} className="text-muted text-sm">
            {t.yourAnswer}
          </label>
          <input
            id={id}
            type="text"
            dir="ltr"
            autoComplete="off"
            maxLength={200}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={t.fillPlaceholder}
            className="border-line bg-surface text-ink min-h-[44px] rounded-[var(--radius-control)] border px-3 text-base"
          />
        </fieldset>
      );
    }
    case "essay": {
      return (
        <EssayQuestionInput
          prompt={prompt}
          data={data as { allowText?: boolean; allowImage?: boolean }}
          value={value}
          onChange={onChange}
          locale={locale}
          disabled={disabled}
        />
      );
    }
  }
}

function EssayQuestionInput({
  prompt,
  data,
  value,
  onChange,
  locale,
  disabled,
}: {
  prompt: React.ReactNode;
  data: { allowText?: boolean; allowImage?: boolean };
  value: unknown;
  onChange: (value: unknown) => void;
  locale: Locale;
  disabled?: boolean;
}) {
  const ar = locale === "ar";
  const allowText = data.allowText !== false;
  const allowImage = data.allowImage !== false;
  const current = (typeof value === "object" && value !== null ? value : {}) as {
    text?: string;
    imageFileId?: string;
    imageName?: string;
  };
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleImage = async (file: File) => {
    setUploadError(null);
    const mime = file.type || "image/png";
    if (!["image/png", "image/jpeg", "application/pdf"].includes(mime)) {
      setUploadError(ar ? "يرجى اختيار صورة PNG أو JPG أو ملف PDF." : "Choose PNG, JPG, or PDF.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setUploadError(ar ? "الحد الأقصى لحجم الملف 20 ميجابايت." : "Max file size is 20 MB.");
      return;
    }
    setUploading(true);
    try {
      const up = await startUpload({ purpose: "submission", name: file.name, mime, size: file.size });
      if (!up.ok) throw new Error(up.error);
      const putRes = await fetch(up.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": mime },
        body: file,
      });
      if (!putRes.ok) throw new Error("upload failed");
      const fin = await finishUpload(up.data.fileId);
      if (!fin.ok) throw new Error(fin.error);
      if (mime.startsWith("image/")) setPreviewUrl(URL.createObjectURL(file));
      onChange({ ...current, imageFileId: up.data.fileId, imageName: file.name });
    } catch {
      setUploadError(ar ? "تعذر رفع صورة الحل. حاول مرة أخرى." : "Failed to upload solution image.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-3">
      {prompt}
      {allowText && (
        <textarea
          rows={4}
          value={current.text ?? ""}
          onChange={(e) => onChange({ ...current, text: e.target.value })}
          placeholder={ar ? "اكتب خطوات الحل أو الإجابة النصية هنا..." : "Write your solution steps here..."}
          className="border-line bg-surface text-ink min-h-[110px] w-full rounded-[var(--radius-control)] border p-3 text-sm"
        />
      )}
      {allowImage && (
        <div className="border-line bg-surface-2/60 space-y-2 rounded-xl border border-dashed p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-ink text-xs font-bold">
              {ar ? "أو ارفع صورة للحل المكتوب بخط اليد (PNG / JPG / PDF)" : "Or upload a photo of your solution"}
            </span>
            <label className="bg-lime text-lime-ink inline-flex min-h-[38px] cursor-pointer items-center rounded-xl px-3.5 text-xs font-extrabold shadow-2xs hover:opacity-90">
              {uploading ? (ar ? "جاري الرفع..." : "Uploading...") : ar ? "📷 رفع صورة الحل" : "Upload Solution"}
              <input
                type="file"
                accept="image/png,image/jpeg,application/pdf,.png,.jpg,.jpeg,.pdf"
                className="hidden"
                disabled={disabled || uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImage(f);
                }}
              />
            </label>
          </div>
          {current.imageFileId && (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
              <span>✅ {current.imageName || (ar ? "تم إرفاق صورة الحل" : "Solution attached")}</span>
              <button
                type="button"
                onClick={() => {
                  setPreviewUrl(null);
                  onChange({ ...current, imageFileId: undefined, imageName: undefined });
                }}
                className="text-rose-700 hover:underline"
              >
                {ar ? "إزالة" : "Remove"}
              </button>
            </div>
          )}
          {previewUrl && (
            <img src={previewUrl} alt="معاينة الحل" className="border-line max-h-56 rounded-lg border object-contain" />
          )}
          {uploadError && <p className="text-xs font-bold text-rose-700">{uploadError}</p>}
        </div>
      )}
    </fieldset>
  );
}

/** True when the student gave some answer (used for the overview grid and the submit warning). */
export function isAnswered(q: StudentQuestion, value: unknown) {
  if (value === undefined || value === null) return false;
  if (q.type === "fill") return typeof value === "string" && value.trim().length > 0;
  if (q.type === "multiple") return Array.isArray(value) && value.length > 0;
  if (q.type === "match") return Array.isArray(value) && value.every((v) => typeof v === "number" && v >= 0);
  if (q.type === "essay") {
    const v = value as { text?: string; imageFileId?: string };
    return Boolean(v?.text?.trim() || v?.imageFileId);
  }
  return true;
}
