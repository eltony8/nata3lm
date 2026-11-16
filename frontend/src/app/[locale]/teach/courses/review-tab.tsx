"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { submitForReview } from "@/server/modules/catalog/controller/catalog.controller";

export type ReviewRequestItem = {
  id: string;
  submittedAt: Date | string;
  submittedBy: string;
  note: string | null;
  decision: string | null;
  decisionNote: string | null;
  decidedAt: Date | string | null;
};

export function ReviewTab({
  courseId,
  status: initialStatus,
  canEdit,
  reviews,
  locale,
  dict,
}: {
  courseId: string;
  status: string;
  canEdit: boolean;
  reviews: ReviewRequestItem[];
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticStatus, setOptimisticStatus] = useState<string | null>(null);
  const currentStatus = optimisticStatus ?? initialStatus;
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || currentStatus !== "draft") return;
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        const res = await submitForReview(courseId, note.trim() || undefined);
        if (!res.ok) {
          const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
          const msg =
            (dict.errors.course as Record<string, string>)[errKey] ||
            (dict.errors as unknown as Record<string, string>)[res.error] ||
            dict.errors.invalid;
          setErrorMsg(msg);
          return;
        }
        setOptimisticStatus("in_review");
        setSuccessMsg(dict.teach.submitReviewTitle);
        router.refresh();
      } catch {
        setErrorMsg(dict.errors.server);
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800 dark:border-green-900/40 dark:bg-green-950/20 dark:text-green-300"
        >
          {successMsg}
        </div>
      )}

      {/* Submission form if editable draft */}
      {canEdit && currentStatus === "draft" && (
        <form
          onSubmit={handleSubmit}
          className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5 sm:p-6"
        >
          <div>
            <h2 className="font-display text-ink text-lg font-bold">{dict.teach.submitReviewTitle}</h2>
            <p className="text-muted mt-1 text-sm">{dict.teach.submitReviewDesc}</p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="review-note" className="text-ink text-sm font-bold">
              {dict.teach.submitNoteLabel}
            </label>
            <textarea
              id="review-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={dict.teach.submitNotePlaceholder}
              className="border-line bg-surface text-ink focus:border-primary rounded-[var(--radius-control)] border p-3 text-sm"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-6 text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isPending ? dict.teach.submitting : dict.teach.submitReviewButton}
            </button>
          </div>
        </form>
      )}

      {/* Status banners */}
      {currentStatus === "in_review" && (
        <div className="border-line bg-signal-soft text-signal-ink rounded-[var(--radius-card)] border p-5 text-sm font-medium">
          {dict.teach.readOnlyInReview}
        </div>
      )}

      {currentStatus === "published" && (
        <div className="border-line bg-primary-soft text-primary rounded-[var(--radius-card)] border p-5 text-sm font-medium">
          {dict.teach.readOnlyPublished}
        </div>
      )}

      {/* Review history */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-5 sm:p-6">
        <h2 className="font-display text-ink text-lg font-bold">{dict.teach.reviewHistory}</h2>

        {reviews.length === 0 ? (
          <p className="text-muted text-sm">{dict.teach.noReviews}</p>
        ) : (
          <div className="flex flex-col gap-4">
            {reviews.map((req) => (
              <div
                key={req.id}
                className="border-line bg-surface-2 flex flex-col gap-2.5 rounded-[var(--radius-control)] border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted">
                    {new Date(req.submittedAt).toLocaleString(
                      locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                      },
                    )}
                  </span>
                  {req.decision && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        req.decision === "approved"
                          ? "bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                      }`}
                    >
                      {req.decision === "approved" ? dict.teach.decisionApproved : dict.teach.decisionChanges}
                    </span>
                  )}
                </div>

                {req.note && (
                  <p className="text-ink text-sm">
                    <span className="text-muted font-bold">{dict.admin.reviews.teacherNote}: </span>
                    {req.note}
                  </p>
                )}

                {req.decisionNote && (
                  <div className="border-line bg-surface text-ink rounded-[var(--radius-control)] border p-3 text-sm">
                    <span className="text-primary block text-xs font-bold">{dict.teach.adminNote}:</span>
                    <p className="mt-1">{req.decisionNote}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
