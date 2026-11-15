"use client";

import { useState } from "react";
import Link from "next/link";

export type CheckQuestionData = {
  type: "single" | "multiple" | "truefalse";
  promptEn: string;
  promptAr: string;
  options: string[];
  answer: number[];
  explanationAr: string;
};

export function CheckBlock({
  question,
  canInteract,
  locale,
  signInHref,
}: {
  question: CheckQuestionData;
  canInteract: boolean;
  locale: string;
  signInHref: string;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);

  const toggleOption = (idx: number) => {
    if (checked) return;
    if (question.type === "multiple") {
      setSelected((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
    } else {
      setSelected([idx]);
    }
  };

  const isCorrect =
    checked && selected.length === question.answer.length && selected.every((idx) => question.answer.includes(idx));

  const checkLabel = locale === "ar" ? "اتأكد" : "Check Answer";
  const tryAgainLabel = locale === "ar" ? "جرّب تاني" : "Try Again";
  const signInLabel = locale === "ar" ? "سجّل دخول عشان تحل" : "Sign in to answer";

  return (
    <div className="border-line bg-surface my-6 rounded-2xl border p-5 shadow-xs sm:p-6">
      {/* Header Badge */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-900 dark:bg-purple-950/60 dark:text-purple-300">
          ⚡ {locale === "ar" ? "سؤال سريع" : "Quick Check"}
        </span>
        <span className="text-muted text-xs">
          {question.type === "multiple"
            ? locale === "ar"
              ? "اختيار من متعدد (إجابة أو أكثر)"
              : "Multiple Choice"
            : locale === "ar"
              ? "إجابة واحدة"
              : "Single Choice"}
        </span>
      </div>

      {/* Prompts */}
      <div className="mb-4 space-y-1">
        <p dir="ltr" className="text-ink text-start text-base font-bold">
          {question.promptEn}
        </p>
        {question.promptAr && <p className="text-muted text-sm">{question.promptAr}</p>}
      </div>

      {/* Options */}
      <div className="mb-5 space-y-2">
        {question.options.map((opt, idx) => {
          const isSelected = selected.includes(idx);
          const isAnswer = question.answer.includes(idx);

          let optionStyle = "border-line bg-surface hover:bg-surface-2 text-ink";
          if (checked) {
            if (isAnswer) {
              optionStyle =
                "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-bold";
            } else if (isSelected && !isAnswer) {
              optionStyle = "border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200";
            }
          } else if (isSelected) {
            optionStyle = "border-primary bg-primary-soft text-primary font-bold shadow-2xs";
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => toggleOption(idx)}
              disabled={!canInteract}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-start text-xs transition-colors sm:text-sm ${optionStyle}`}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span>{opt}</span>
              </div>
              {checked && isAnswer && <span className="font-bold text-emerald-600">✓</span>}
              {checked && isSelected && !isAnswer && <span className="font-bold text-rose-600">✗</span>}
            </button>
          );
        })}
      </div>

      {/* Interaction Footer */}
      {!canInteract ? (
        <div className="border-line flex items-center justify-between border-t pt-4">
          <p className="text-muted text-xs">{signInLabel}</p>
          <Link
            href={signInHref}
            className="bg-primary text-primary-ink inline-flex min-h-[40px] items-center rounded-[var(--radius-control)] px-5 text-xs font-bold no-underline"
          >
            {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
          </Link>
        </div>
      ) : (
        <div>
          {!checked ? (
            <button
              type="button"
              onClick={() => setChecked(true)}
              disabled={selected.length === 0}
              className="bg-primary text-primary-ink inline-flex min-h-[42px] items-center rounded-[var(--radius-control)] px-6 text-xs font-bold shadow-xs transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {checkLabel}
            </button>
          ) : (
            <div className="border-line space-y-3 border-t pt-4">
              <div className="flex items-center justify-between">
                <p className={`text-sm font-bold ${isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                  {isCorrect
                    ? locale === "ar"
                      ? "إجابة صحيحة! أحسنت 🎯"
                      : "Correct answer! 🎯"
                    : locale === "ar"
                      ? "إجابة غير صحيحة، راجع الشرح بالأسفل 👇"
                      : "Incorrect answer, see explanation below 👇"}
                </p>
                {!isCorrect && (
                  <button
                    type="button"
                    onClick={() => {
                      setChecked(false);
                      setSelected([]);
                    }}
                    className="text-primary text-xs font-bold hover:underline"
                  >
                    {tryAgainLabel}
                  </button>
                )}
              </div>

              {/* Explanation in Arabic */}
              {question.explanationAr && (
                <div className="bg-surface-2 text-ink border-line rounded-xl border p-4 text-xs leading-relaxed">
                  <span className="mb-1 block font-bold">
                    {locale === "ar" ? "💡 الشرح والتوضيح:" : "💡 Explanation:"}
                  </span>
                  <p>{question.explanationAr}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
