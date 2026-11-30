"use client";

import { useState } from "react";
import type { Locale } from "@shared/i18n";
import type { QuestionInput, QuestionType } from "@shared/quiz";
import { assessmentText, errorText } from "./text";
import type { ActionResult } from "@/server/common/action-result";

const inputCls =
  "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm aria-[invalid=true]:border-rose-500";
const btnCls =
  "bg-lime text-lime-ink inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 text-sm font-extrabold shadow-2xs disabled:opacity-60";
const ghostCls =
  "border-line text-ink inline-flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] border px-3 text-sm font-bold hover:bg-surface-2";

export type EditableQuestion = {
  id: string;
  type: QuestionType;
  promptEn: string;
  promptAr: string;
  data: Record<string, unknown>;
  answer: unknown;
  explanationAr: string;
  points: number;
};

function initialOptions(q?: EditableQuestion): string[] {
  const opts = q?.data?.options;
  if (Array.isArray(opts) && opts.length >= 2) return opts.map(String);
  return ["", ""];
}

function initialOrderItems(q?: EditableQuestion): string[] {
  const items = q?.data?.items;
  if (Array.isArray(items) && items.length >= 2) {
    if (Array.isArray(q?.answer)) {
      return (q.answer as number[]).map((i) => String(items[i] ?? ""));
    }
    return items.map(String);
  }
  return ["", ""];
}

function initialMatchPairs(q?: EditableQuestion): { left: string; right: string }[] {
  const left = q?.data?.left;
  const right = q?.data?.right;
  if (Array.isArray(left) && Array.isArray(right) && left.length >= 2) {
    const ans = Array.isArray(q?.answer) ? (q.answer as number[]) : left.map((_, i) => i);
    return left.map((l, i) => ({
      left: String(l ?? ""),
      right: String(right[ans[i] ?? i] ?? ""),
    }));
  }
  return [
    { left: "", right: "" },
    { left: "", right: "" },
  ];
}

function initialFillAccepted(q?: EditableQuestion): string[] {
  if (q?.type === "fill" && Array.isArray(q.answer) && q.answer.length > 0) {
    return q.answer.map(String);
  }
  return [""];
}

export function QuestionBuilderForm({
  locale,
  question,
  onSave,
  onCancel,
}: {
  locale: Locale;
  question?: EditableQuestion;
  onSave: (payload: QuestionInput, questionId?: string) => Promise<ActionResult<unknown>>;
  onCancel: () => void;
}) {
  const t = assessmentText(locale);
  const ar = locale === "ar";

  const [type, setType] = useState<QuestionType>(question?.type ?? "single");
  const [points, setPoints] = useState<number>(question?.points ?? 1);
  const [promptEn, setPromptEn] = useState(question?.promptEn ?? "");
  const [promptAr, setPromptAr] = useState(question?.promptAr ?? "");
  const [explanationAr, setExplanationAr] = useState(question?.explanationAr ?? "");

  // Choice options state (for single & multiple)
  const [options, setOptions] = useState<string[]>(() => initialOptions(question));
  const [singleCorrect, setSingleCorrect] = useState<number>(
    question?.type === "single" && typeof question.answer === "number" ? question.answer : 0,
  );
  const [multiCorrect, setMultiCorrect] = useState<number[]>(
    question?.type === "multiple" && Array.isArray(question.answer) ? (question.answer as number[]) : [0],
  );

  // True/False state
  const [tfCorrect, setTfCorrect] = useState<boolean>(
    question?.type === "truefalse" ? question.answer !== false : true,
  );

  // Order state
  const [orderItems, setOrderItems] = useState<string[]>(() => initialOrderItems(question));

  // Match pairs state
  const [matchPairs, setMatchPairs] = useState<{ left: string; right: string }[]>(() => initialMatchPairs(question));

  // Fill state
  const [fillTemplate, setFillTemplate] = useState<string>(
    question?.type === "fill" && typeof question.data?.template === "string" ? question.data.template : "",
  );
  const [fillAccepted, setFillAccepted] = useState<string[]>(() => initialFillAccepted(question));

  // Essay / Problem state
  const [allowText, setAllowText] = useState<boolean>(
    question?.type === "essay" && typeof question.data?.allowText === "boolean" ? question.data.allowText : true,
  );
  const [allowImage, setAllowImage] = useState<boolean>(
    question?.type === "essay" && typeof question.data?.allowImage === "boolean" ? question.data.allowImage : true,
  );
  const [essayModelAnswer, setEssayModelAnswer] = useState<string>(
    question?.type === "essay" && typeof question.answer === "string" ? question.answer : "",
  );

  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleMultiCorrect = (idx: number) => {
    setMultiCorrect((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  const removeOption = (idx: number) => {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, i) => i !== idx));
    if (singleCorrect === idx) setSingleCorrect(0);
    else if (singleCorrect > idx) setSingleCorrect(singleCorrect - 1);
    setMultiCorrect((prev) => prev.filter((i) => i !== idx).map((i) => (i > idx ? i - 1 : i)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFields({});
    setError(null);

    let data: unknown = {};
    let answer: unknown;

    if (type === "single" || type === "multiple") {
      const cleaned = options.map((o) => o.trim());
      if (cleaned.some((o) => !o)) {
        setError(
          ar ? "يرجى ملء نص جميع الاختيارات أو حذف الاختيارات الفارغة." : "Fill all options or remove empty ones.",
        );
        return;
      }
      data = { options: cleaned };
      if (type === "single") {
        answer = Math.min(singleCorrect, cleaned.length - 1);
      } else {
        const valid = multiCorrect.filter((i) => i >= 0 && i < cleaned.length);
        if (valid.length === 0) {
          setError(ar ? "اختر إجابة صحيحة واحدة على الأقل." : "Select at least one correct option.");
          return;
        }
        answer = valid;
      }
    } else if (type === "truefalse") {
      data = {};
      answer = tfCorrect;
    } else if (type === "order") {
      const cleaned = orderItems.map((s) => s.trim()).filter(Boolean);
      data = { items: cleaned };
      answer = cleaned.map((_, i) => i);
    } else if (type === "match") {
      const cleaned = matchPairs.filter((p) => p.left.trim() && p.right.trim());
      data = { left: cleaned.map((p) => p.left.trim()), right: cleaned.map((p) => p.right.trim()) };
      answer = cleaned.map((_, i) => i);
    } else if (type === "fill") {
      data = { template: fillTemplate.trim() };
      answer = fillAccepted.map((s) => s.trim()).filter(Boolean);
    } else if (type === "essay") {
      data = { allowText: allowText || !allowImage, allowImage };
      answer = essayModelAnswer.trim();
    }

    const payload: QuestionInput = {
      type,
      promptEn: promptEn.trim(),
      promptAr: promptAr.trim() || promptEn.trim(),
      explanationAr: explanationAr.trim() || "—",
      points: Number(points) || 1,
      data,
      answer,
    };

    setBusy(true);
    const res = await onSave(payload, question?.id);
    setBusy(false);

    if (!res.ok) {
      setFields(res.fields ?? {});
      setError(errorText(t, res.error));
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border-primary bg-surface flex flex-col gap-5 rounded-[var(--radius-card)] border-2 p-5 shadow-xs"
      noValidate
    >
      {/* Type & Points */}
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div className="flex flex-col gap-1.5 text-sm">
          <span className="text-ink font-bold">{t.type}</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(t.types) as QuestionType[]).map((k) => {
              const active = type === k;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={!!question}
                  onClick={() => setType(k)}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60 ${
                    active ? "border-lime bg-lime text-lime-ink" : "border-line bg-surface-2 text-muted hover:text-ink"
                  }`}
                >
                  {t.types[k]}
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-ink font-bold">{t.points}</span>
          <input
            type="number"
            min={1}
            max={100}
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
            className={inputCls}
          />
        </label>
      </div>

      {/* Prompts */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-ink font-bold">{t.promptEn} *</span>
          <textarea
            value={promptEn}
            onChange={(e) => setPromptEn(e.target.value)}
            rows={2}
            dir="ltr"
            placeholder="Write the question prompt..."
            className={`${inputCls} py-2`}
            aria-invalid={!!fields.promptEn}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-ink font-bold">{t.promptAr}</span>
          <textarea
            value={promptAr}
            onChange={(e) => setPromptAr(e.target.value)}
            rows={2}
            dir="rtl"
            placeholder={
              ar ? "الترجمة أو نص السؤال بالعربي (يُملأ تلقائياً إذا تُرك فارغاً)" : "Arabic prompt (optional)"
            }
            className={`${inputCls} py-2`}
            aria-invalid={!!fields.promptAr}
          />
        </label>
      </div>

      {/* Individual Options Builder for Single / Multiple Choice */}
      {(type === "single" || type === "multiple") && (
        <div className="border-line bg-surface-2/60 space-y-3 rounded-2xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-ink text-sm font-bold">
                {ar ? "الاختيارات (حدّد الإجابة الصحيحة بجانب الاختيار)" : "Options (mark the correct answer)"}
              </p>
              <p className="text-muted text-xs">
                {type === "single"
                  ? ar
                    ? "اختر الدائرة بجانب الإجابة الصحيحة الوحيدة"
                    : "Select the single correct option"
                  : ar
                    ? "علّم المربعات بجانب كل الإجابات الصحيحة"
                    : "Check all correct options"}
              </p>
            </div>
            {options.length < 8 && (
              <button
                type="button"
                onClick={() => setOptions((prev) => [...prev, ""])}
                className="bg-lime text-lime-ink inline-flex min-h-[38px] items-center rounded-xl px-3.5 text-xs font-extrabold shadow-2xs hover:opacity-90"
              >
                + {ar ? "إضافة اختيار" : "Add option"}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {options.map((opt, idx) => {
              const isCorrectOpt = type === "single" ? singleCorrect === idx : multiCorrect.includes(idx);
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 transition-colors ${
                    isCorrectOpt ? "border-lime bg-lime/15" : "border-line bg-surface"
                  }`}
                >
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 px-1.5">
                    <input
                      type={type === "single" ? "radio" : "checkbox"}
                      name="correct-option-selector"
                      checked={isCorrectOpt}
                      onChange={() => {
                        if (type === "single") setSingleCorrect(idx);
                        else toggleMultiCorrect(idx);
                      }}
                      className="accent-primary size-4 cursor-pointer"
                      aria-label={ar ? `تحديد الاختيار ${idx + 1} كإجابة صحيحة` : `Mark option ${idx + 1} as correct`}
                    />
                    <span className="text-muted text-xs font-bold">{idx + 1}.</span>
                  </label>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOptions((prev) => prev.map((o, i) => (i === idx ? val : o)));
                    }}
                    placeholder={ar ? `اكتب الاختيار رقم ${idx + 1}...` : `Option ${idx + 1}...`}
                    className="text-ink min-h-[38px] flex-1 bg-transparent px-2 text-sm focus:outline-hidden"
                  />
                  {isCorrectOpt && (
                    <span className="bg-lime text-lime-ink hidden rounded-full px-2 py-0.5 text-[10px] font-extrabold sm:inline-block">
                      {ar ? "إجابة صحيحة" : "Correct"}
                    </span>
                  )}
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      aria-label={ar ? `حذف الاختيار ${idx + 1}` : `Remove option ${idx + 1}`}
                      className="text-muted inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold hover:bg-rose-50 hover:text-rose-700"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* True / False */}
      {type === "truefalse" && (
        <div className="space-y-2">
          <span className="text-ink block text-sm font-bold">{t.correctTf}</span>
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            {[
              { val: true, label: t.trueLabel },
              { val: false, label: t.falseLabel },
            ].map((item) => (
              <button
                key={String(item.val)}
                type="button"
                onClick={() => setTfCorrect(item.val)}
                className={`min-h-[44px] rounded-xl border text-sm font-extrabold transition-colors ${
                  tfCorrect === item.val
                    ? "border-lime bg-lime text-lime-ink"
                    : "border-line bg-surface-2 text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Order Builder */}
      {type === "order" && (
        <div className="border-line bg-surface-2/60 space-y-3 rounded-2xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-ink text-sm font-bold">
              {ar ? "عناصر الترتيب (بالترتيب الصحيح من الأعلى للأسفل)" : "Items in correct order"}
            </p>
            {orderItems.length < 10 && (
              <button
                type="button"
                onClick={() => setOrderItems((prev) => [...prev, ""])}
                className="bg-lime text-lime-ink inline-flex min-h-[36px] items-center rounded-xl px-3 text-xs font-extrabold"
              >
                + {ar ? "إضافة خطوة" : "Add step"}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {orderItems.map((item, idx) => (
              <div key={idx} className="border-line bg-surface flex items-center gap-2 rounded-xl border p-2">
                <span className="bg-primary-soft text-primary flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOrderItems((prev) => prev.map((x, i) => (i === idx ? val : x)));
                  }}
                  placeholder={ar ? `الخطوة ${idx + 1}...` : `Step ${idx + 1}...`}
                  className="text-ink min-h-[36px] flex-1 bg-transparent px-2 text-sm focus:outline-hidden"
                />
                {orderItems.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOrderItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted inline-flex size-8 items-center justify-center rounded-lg font-bold hover:text-rose-700"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Match Pairs Builder */}
      {type === "match" && (
        <div className="border-line bg-surface-2/60 space-y-3 rounded-2xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-ink text-sm font-bold">{ar ? "أزواج التوصيل" : "Matching pairs"}</p>
            {matchPairs.length < 10 && (
              <button
                type="button"
                onClick={() => setMatchPairs((prev) => [...prev, { left: "", right: "" }])}
                className="bg-lime text-lime-ink inline-flex min-h-[36px] items-center rounded-xl px-3 text-xs font-extrabold"
              >
                + {ar ? "إضافة زوج" : "Add pair"}
              </button>
            )}
          </div>
          <div className="space-y-2">
            {matchPairs.map((pair, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <input
                  type="text"
                  value={pair.left}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMatchPairs((prev) => prev.map((p, i) => (i === idx ? { ...p, left: val } : p)));
                  }}
                  placeholder={ar ? `العنصر ${idx + 1}` : `Left ${idx + 1}`}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={pair.right}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMatchPairs((prev) => prev.map((p, i) => (i === idx ? { ...p, right: val } : p)));
                  }}
                  placeholder={ar ? `المقابل ${idx + 1}` : `Right ${idx + 1}`}
                  className={inputCls}
                />
                {matchPairs.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setMatchPairs((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted inline-flex size-9 items-center justify-center rounded-lg font-bold hover:text-rose-700"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fill in the Blank */}
      {type === "fill" && (
        <div className="border-line bg-surface-2/60 space-y-3 rounded-2xl border p-4">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-ink font-bold">{t.template}</span>
            <input
              type="text"
              dir="ltr"
              value={fillTemplate}
              onChange={(e) => setFillTemplate(e.target.value)}
              placeholder="Example: The capital of Egypt is ___"
              className={inputCls}
            />
          </label>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-ink text-sm font-bold">{t.accepted}</span>
              <button
                type="button"
                onClick={() => setFillAccepted((prev) => [...prev, ""])}
                className="bg-lime text-lime-ink inline-flex min-h-[34px] items-center rounded-xl px-3 text-xs font-extrabold"
              >
                + {ar ? "إضافة إجابة مقبولة" : "Add accepted answer"}
              </button>
            </div>
            {fillAccepted.map((ans, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={ans}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFillAccepted((prev) => prev.map((a, i) => (i === idx ? val : a)));
                  }}
                  placeholder={ar ? `إجابة مقبولة ${idx + 1}` : `Accepted answer ${idx + 1}`}
                  className={inputCls}
                />
                {fillAccepted.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setFillAccepted((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted inline-flex size-9 items-center justify-center rounded-lg font-bold hover:text-rose-700"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Essay / Problem Solving */}
      {type === "essay" && (
        <div className="border-line bg-surface-2/60 space-y-3 rounded-2xl border p-4">
          <p className="text-ink text-sm font-bold">
            {ar ? "إعدادات السؤال المقالي / المسألة" : "Essay / Problem Settings"}
          </p>
          <div className="flex flex-wrap gap-4 text-xs font-bold">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={allowText}
                onChange={(e) => setAllowText(e.target.checked)}
                className="size-4"
              />
              <span className="text-ink">{ar ? "السماح بالإجابة النصية" : "Allow text answer"}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={allowImage}
                onChange={(e) => setAllowImage(e.target.checked)}
                className="size-4"
              />
              <span className="text-ink">{ar ? "السماح برفع صورة للحل" : "Allow uploading solution image"}</span>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-ink font-bold">
              {ar ? "نموذج الإجابة / خطوات الحل (اختياري)" : "Model answer / rubric (optional)"}
            </span>
            <textarea
              value={essayModelAnswer}
              onChange={(e) => setEssayModelAnswer(e.target.value)}
              rows={2}
              placeholder={ar ? "اكتب خطوات الحل النموذجية لتظهر للطالب بعد التسليم..." : "Model answer..."}
              className={`${inputCls} py-2`}
            />
          </label>
        </div>
      )}

      {/* Explanation */}
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-ink font-bold">{t.explanationAr}</span>
        <textarea
          value={explanationAr}
          onChange={(e) => setExplanationAr(e.target.value)}
          rows={2}
          dir="rtl"
          placeholder={ar ? "شرح الإجابة الذي يظهر للطالب بعد الحل (اختياري)" : "Explanation shown after answering"}
          className={`${inputCls} py-2`}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={btnCls}>
          {busy ? (ar ? "جاري الحفظ..." : "Saving...") : t.save}
        </button>
        <button type="button" onClick={onCancel} className={ghostCls}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
