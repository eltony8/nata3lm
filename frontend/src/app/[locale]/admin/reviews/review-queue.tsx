"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import type { Dictionary } from "@/i18n/dictionaries";
import { decideReview } from "@/server/modules/catalog/controller/catalog.controller";

export type QueueItem = {
  courseId: string;
  titleAr: string;
  titleEn: string;
  submittedAt: Date | string;
  submittedBy: string;
  note: string | null;
};

export function ReviewQueue({ items, locale, dict }: { items: QueueItem[]; locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<"approved" | "changes_requested" | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourseId || !actionType) return;
    if (actionType === "changes_requested" && !decisionNote.trim()) {
      setErrorMsg(dict.admin.reviews.decisionNoteRequired);
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        const res = await decideReview(activeCourseId, actionType, decisionNote.trim() || undefined);
        if (!res.ok) {
          const errKey = res.error.startsWith("course.") ? res.error.slice(7) : res.error;
          const msg =
            (dict.errors.course as Record<string, string>)[errKey] ||
            (dict.errors as unknown as Record<string, string>)[res.error] ||
            dict.errors.invalid;
          setErrorMsg(msg);
          return;
        }
        setSuccessMsg(
          actionType === "approved" ? dict.admin.reviews.approvedSuccess : dict.admin.reviews.changesSuccess,
        );
        setActiveCourseId(null);
        setActionType(null);
        setDecisionNote("");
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

      {/* Decision Modal / Drawer */}
      {activeCourseId && actionType && (
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-5 shadow-sm">
          <form onSubmit={handleDecision} className="flex flex-col gap-4">
            <h3 className="font-display text-ink text-base font-bold">
              {actionType === "approved" ? dict.admin.reviews.confirmApprove : dict.admin.reviews.confirmChanges}
            </h3>

            <div className="flex flex-col gap-2">
              <label htmlFor="decision-note" className="text-ink text-sm font-bold">
                {dict.admin.reviews.decisionNote} {actionType === "changes_requested" && "*"}
              </label>
              <textarea
                id="decision-note"
                rows={3}
                required={actionType === "changes_requested"}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder={dict.admin.reviews.decisionNote}
                className="border-line bg-surface text-ink focus:border-primary rounded-[var(--radius-control)] border p-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isPending}
                className={`min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold text-white transition-opacity disabled:opacity-50 ${
                  actionType === "approved" ? "bg-green-600 hover:bg-green-700" : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {isPending
                  ? dict.admin.reviews.processing
                  : actionType === "approved"
                    ? dict.admin.reviews.approve
                    : dict.admin.reviews.confirmChanges}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveCourseId(null);
                  setActionType(null);
                  setDecisionNote("");
                }}
                className="border-line hover:bg-surface-2 text-ink min-h-[44px] rounded-[var(--radius-control)] border px-4 text-sm font-semibold"
              >
                {dict.admin.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {items.length === 0 ? (
        <div className="border-line bg-surface rounded-[var(--radius-card)] border p-12 text-center text-sm">
          <p className="text-muted">{dict.admin.reviews.empty}</p>
        </div>
      ) : (
        <div className="bg-surface overflow-x-auto rounded-[var(--radius-card)] border border-[var(--color-line)]">
          <table className="w-full text-start text-sm">
            <thead className="border-line bg-surface-2 text-muted border-b text-xs tracking-wider uppercase">
              <tr>
                <th className="px-4 py-3 text-start font-bold">{dict.admin.reviews.course}</th>
                <th className="px-4 py-3 text-start font-bold">{dict.admin.reviews.submittedAt}</th>
                <th className="px-4 py-3 text-start font-bold">{dict.admin.reviews.teacherNote}</th>
                <th className="px-4 py-3 text-end font-bold">{dict.admin.table.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {items.map((item) => (
                <tr key={item.courseId} className="hover:bg-surface-2/50 transition-colors">
                  <td className="text-ink px-4 py-4 font-bold">
                    <div>{locale === "ar" ? item.titleAr : item.titleEn}</div>
                    <div className="text-muted text-xs font-normal">
                      {locale === "ar" ? item.titleEn : item.titleAr}
                    </div>
                  </td>
                  <td className="text-muted px-4 py-4 text-xs whitespace-nowrap">
                    {new Date(item.submittedAt).toLocaleString(
                      locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
                      {
                        dateStyle: "medium",
                        timeStyle: "short",
                      },
                    )}
                  </td>
                  <td className="text-muted max-w-xs truncate px-4 py-4 text-xs">{item.note || "-"}</td>
                  <td className="px-4 py-4 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href={`/${locale}/teach/courses/${item.courseId}`}
                        className="border-line hover:bg-surface-2 text-ink inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] border px-3 text-xs font-semibold no-underline"
                      >
                        {dict.admin.reviews.viewCourse}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCourseId(item.courseId);
                          setActionType("approved");
                          setDecisionNote("");
                        }}
                        className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] bg-green-600 px-3 text-xs font-bold text-white hover:bg-green-700"
                      >
                        {dict.admin.reviews.approve}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCourseId(item.courseId);
                          setActionType("changes_requested");
                          setDecisionNote("");
                        }}
                        className="inline-flex min-h-[36px] items-center rounded-[var(--radius-control)] bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        {dict.admin.reviews.requestChanges}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
