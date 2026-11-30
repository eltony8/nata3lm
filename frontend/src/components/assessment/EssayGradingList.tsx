"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import {
  attemptEssayFileUrlAction,
  gradeEssayResponseAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import type { EssayGradeItemDto } from "@/server/modules/assessments/service/assessments.service";

export function EssayGradingList({ locale, items }: { locale: Locale; items: EssayGradeItemDto[] }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [scores, setScores] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      items.map((it) => [`${it.attemptId}:${it.questionId}`, it.gradedScore !== null ? String(it.gradedScore) : ""]),
    ),
  );
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((it) => [`${it.attemptId}:${it.questionId}`, it.feedback])),
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  if (items.length === 0) {
    return (
      <p className="border-line bg-surface text-muted rounded-[var(--radius-card)] border p-6 text-center text-sm">
        {ar ? "لا توجد إجابات مقالية مُسلّمة بعد." : "No submitted essay answers yet."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {items.map((it) => {
        const k = `${it.attemptId}:${it.questionId}`;
        const msg = statusMsg[k];
        return (
          <div key={k} className="border-line bg-surface space-y-3 rounded-[var(--radius-card)] border p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-ink text-sm font-black">
                  {it.studentName} <span className="text-muted text-xs font-normal">({it.studentEmail})</span>
                </p>
                <p className="text-muted mt-0.5 text-xs font-bold" dir="ltr">
                  {it.questionPromptEn}
                </p>
                {it.questionPromptAr && it.questionPromptAr !== it.questionPromptEn && (
                  <p className="text-muted text-xs">{it.questionPromptAr}</p>
                )}
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  it.gradedScore !== null ? "bg-lime text-lime-ink" : "bg-signal-soft text-signal-ink"
                }`}
              >
                {it.gradedScore !== null
                  ? `${it.gradedScore} / ${it.maxPoints}`
                  : ar
                    ? `بانتظار التصحيح (من ${it.maxPoints})`
                    : `Pending (max ${it.maxPoints})`}
              </span>
            </div>

            {it.text && (
              <div className="border-line bg-surface-2 text-ink rounded-xl border p-3 text-sm whitespace-pre-wrap">
                {it.text}
              </div>
            )}

            {it.imageFileId && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await attemptEssayFileUrlAction(it.attemptId, it.imageFileId!);
                    if (res.ok) window.open(res.data, "_blank", "noopener,noreferrer");
                  }}
                  className="bg-primary-soft text-primary hover:bg-primary hover:text-primary-ink inline-flex min-h-[38px] items-center rounded-xl px-4 text-xs font-extrabold transition-colors"
                >
                  📷{" "}
                  {ar ? `فتح صورة الحل (${it.imageName || "ملف"})` : `Open Solution Image (${it.imageName || "file"})`}
                </button>
              </div>
            )}

            <div className="border-line grid gap-3 border-t pt-3 sm:grid-cols-[140px_1fr_auto] sm:items-end">
              <label className="flex flex-col gap-1 text-xs font-bold">
                <span>{ar ? `الدرجة (من ${it.maxPoints})` : `Score (max ${it.maxPoints})`}</span>
                <input
                  type="number"
                  min={0}
                  max={it.maxPoints}
                  value={scores[k] ?? ""}
                  onChange={(e) => setScores({ ...scores, [k]: e.target.value })}
                  className="border-line bg-surface-2 text-ink min-h-[40px] rounded-xl border px-3 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-bold">
                <span>{ar ? "ملاحظات للطالب (اختياري)" : "Feedback (optional)"}</span>
                <input
                  type="text"
                  value={feedbacks[k] ?? ""}
                  onChange={(e) => setFeedbacks({ ...feedbacks, [k]: e.target.value })}
                  placeholder={ar ? "ملاحظة حول خطوات الحل..." : "Feedback..."}
                  className="border-line bg-surface-2 text-ink min-h-[40px] rounded-xl border px-3 text-sm"
                />
              </label>
              <button
                type="button"
                disabled={busyKey === k}
                onClick={async () => {
                  const score = Number(scores[k]);
                  if (!Number.isFinite(score) || score < 0 || score > it.maxPoints) {
                    setStatusMsg({
                      ...statusMsg,
                      [k]: { ok: false, text: ar ? `أدخل درجة بين 0 و ${it.maxPoints}` : `Enter 0..${it.maxPoints}` },
                    });
                    return;
                  }
                  setBusyKey(k);
                  const res = await gradeEssayResponseAction(it.attemptId, it.questionId, {
                    score: Math.round(score),
                    feedback: feedbacks[k] ?? "",
                  });
                  setBusyKey(null);
                  if (res.ok) {
                    setStatusMsg({
                      ...statusMsg,
                      [k]: {
                        ok: true,
                        text: ar
                          ? `تم الحفظ — مجموع المحاولة: ${res.data.totalScore}/${res.data.maxScore}`
                          : `Saved — Total: ${res.data.totalScore}/${res.data.maxScore}`,
                      },
                    });
                    router.refresh();
                  } else {
                    setStatusMsg({ ...statusMsg, [k]: { ok: false, text: res.error } });
                  }
                }}
                className="bg-lime text-lime-ink min-h-[40px] rounded-xl px-5 text-xs font-extrabold shadow-2xs disabled:opacity-50"
              >
                {busyKey === k ? (ar ? "جاري الحفظ..." : "Saving...") : ar ? "حفظ الدرجة" : "Save Grade"}
              </button>
            </div>
            {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.text}</p>}
          </div>
        );
      })}
    </div>
  );
}
