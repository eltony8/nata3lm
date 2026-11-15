"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { gradeSubmissionAction } from "@/server/modules/assessments/controller/assessments.controller";
import { assessmentText, errorText } from "./text";

/** Score (≤ max) + feedback for one submission; the student is notified by the server. */
export function GradeForm({
  locale,
  submissionId,
  maxScore,
}: {
  locale: Locale;
  submissionId: string;
  maxScore: number | null;
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const res = await gradeSubmissionAction(submissionId, {
      score: Number(f.get("score")),
      feedback: String(f.get("feedback") ?? ""),
    });
    setBusy(false);
    if (!res.ok) return setError(errorText(t, res.error));
    setDone(true);
    router.refresh();
  };

  if (done)
    return (
      <p role="status" className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
        ✓ {t.gradedOk}
      </p>
    );

  const id = `score-${submissionId}`;
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5 text-sm">
        <label htmlFor={id} className="text-ink font-bold">
          {t.scoreOf(maxScore)}
        </label>
        <input
          id={id}
          name="score"
          type="number"
          min={0}
          max={maxScore ?? undefined}
          required
          inputMode="numeric"
          className="border-line bg-surface text-ink min-h-[44px] w-32 rounded-[var(--radius-control)] border px-3 text-sm"
        />
      </div>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="text-ink font-bold">{t.feedback}</span>
        <textarea
          name="feedback"
          rows={3}
          maxLength={4000}
          className="border-line bg-surface text-ink rounded-[var(--radius-control)] border p-3 text-sm"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="bg-primary text-primary-ink min-h-[44px] self-start rounded-[var(--radius-control)] px-5 text-sm font-bold disabled:opacity-60"
      >
        {t.gradeIt}
      </button>
    </form>
  );
}
