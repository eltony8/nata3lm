"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@shared/i18n";
import {
  saveResponsesAction,
  submitAttemptAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import { isAnswered, QuestionInput, type StudentQuestion } from "./QuestionInput";
import { assessmentText, errorText } from "./text";

type Props = {
  locale: Locale;
  attemptId: string;
  title: string;
  /** ISO time from the server; null = untimed quiz. */
  deadlineAt: string | null;
  /** Server time when the page rendered, to correct the device clock. */
  serverNow: string;
  questions: StudentQuestion[];
  initialResponses: Record<string, unknown>;
  resultHref: string;
};

type SaveState = "idle" | "saving" | "saved" | "failed";

const AUTOSAVE_MS = 15_000;
const DEBOUNCE_MS = 1_200;

/**
 * Takes a quiz or timed exam (T-010, RULE-023). The countdown follows the server's deadline (the
 * device clock is corrected by the render-time offset). Answers save after each change (debounced)
 * and every 15 s; the server rejects saves after the deadline and auto-submits on its own.
 */
export function ExamRunner(props: Props) {
  const { locale, attemptId, questions, resultHref } = props;
  const t = assessmentText(locale);
  const router = useRouter();
  const [responses, setResponses] = useState<Record<string, unknown>>(props.initialResponses ?? {});
  const [index, setIndex] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [tabSwitches, setTabSwitches] = useState(0);

  // Clock offset: server time − device time at render.
  const [offset] = useState(() => new Date(props.serverNow).getTime() - Date.now());
  const deadline = props.deadlineAt ? new Date(props.deadlineAt).getTime() : null;
  const [remaining, setRemaining] = useState<number | null>(() =>
    deadline === null ? null : Math.max(0, deadline - (Date.now() + offset)),
  );

  const dirty = useRef<Record<string, unknown>>({});
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finished = useRef(false);

  const flush = useCallback(async () => {
    const pending = dirty.current;
    if (!Object.keys(pending).length || finished.current) return;
    dirty.current = {};
    setSaveState("saving");
    const res = await saveResponsesAction(attemptId, pending);
    if (res.ok) {
      setSaveState("saved");
    } else if (res.error === "assessment.deadline_passed" || res.error === "assessment.already_submitted") {
      finished.current = true;
      setTimeUp(true);
    } else {
      dirty.current = { ...pending, ...dirty.current };
      setSaveState("failed");
    }
  }, [attemptId]);

  const answer = (questionId: string, value: unknown) => {
    setResponses((r) => ({ ...r, [questionId]: value }));
    dirty.current[questionId] = value;
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(flush, DEBOUNCE_MS);
  };

  // Periodic autosave + save when the tab is hidden.
  useEffect(() => {
    const id = setInterval(flush, AUTOSAVE_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        void flush();
        if (deadline !== null && !finished.current) {
          setTabSwitches((c) => c + 1);
        }
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush, deadline]);

  // Anti-accidental close protection
  useEffect(() => {
    if (timeUp || submitting) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [timeUp, submitting]);

  // Countdown.
  useEffect(() => {
    if (deadline === null) return;
    const id = setInterval(() => {
      const left = Math.max(0, deadline - (Date.now() + offset));
      setRemaining(left);
      if (left === 0 && !finished.current) {
        finished.current = true;
        setTimeUp(true);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [deadline, offset]);

  // Time up → the server auto-submits (worker); show the message, then go to the results.
  useEffect(() => {
    if (!timeUp) return;
    const id = setTimeout(async () => {
      // Make sure it's graded even if the worker hasn't run yet: a late submit only finalizes.
      await submitAttemptAction(attemptId);
      router.replace(resultHref);
    }, 2500);
    return () => clearTimeout(id);
  }, [timeUp, attemptId, resultHref, router]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    if (debounce.current) clearTimeout(debounce.current);
    finished.current = true;
    const res = await submitAttemptAction(attemptId, responses);
    if (res.ok || res.error === "assessment.already_submitted") {
      router.replace(resultHref);
      return;
    }
    finished.current = false;
    setSubmitting(false);
    setConfirming(false);
    setError(errorText(t, res.error));
  };

  const q = questions[index];
  const unanswered = questions.filter((x) => !isAnswered(x, responses[x.id])).length;
  const minutesLeft = remaining === null ? null : Math.ceil(remaining / 60_000);
  const lastMinute = remaining !== null && remaining < 60_000;
  const clock =
    remaining === null
      ? null
      : `${String(Math.floor(remaining / 60_000)).padStart(2, "0")}:${String(Math.floor((remaining % 60_000) / 1000)).padStart(2, "0")}`;

  if (timeUp) {
    return (
      <div
        role="alert"
        className="border-line bg-surface mx-auto max-w-lg rounded-[var(--radius-card)] border p-8 text-center"
      >
        <p className="text-4xl" aria-hidden>
          ⏰
        </p>
        <p className="text-ink mt-3 text-lg font-bold">{t.timeUp}</p>
      </div>
    );
  }

  if (!q) return null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {/* Sticky bar: title, timer, save state */}
      <div className="border-line bg-surface sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border px-4 py-3 shadow-xs">
        <h1 className="text-ink text-base font-black">{props.title}</h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted" aria-live="polite">
            {saveState === "saving"
              ? t.saving
              : saveState === "saved"
                ? t.saved
                : saveState === "failed"
                  ? t.saveFailed
                  : ""}
          </span>
          {clock && (
            <span
              className={`rounded-[var(--radius-control)] px-3 py-1 font-mono text-base font-bold tabular-nums ${
                lastMinute ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200" : "bg-surface-2 text-ink"
              }`}
              aria-label={t.timeLeft}
              dir="ltr"
            >
              {clock}
            </span>
          )}
        </div>
        {/* Screen readers: once a minute, not every second. */}
        <p className="sr-only" aria-live={lastMinute ? "assertive" : "polite"}>
          {minutesLeft === null ? "" : lastMinute ? t.oneMinute : t.minutesLeft(minutesLeft)}
        </p>
      </div>

      {tabSwitches > 0 && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-[var(--radius-control)] border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 sm:text-sm dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span className="flex items-center gap-2">
            <span>⚠️</span>
            <span>
              {locale === "ar"
                ? `تنبيه: تم رصد مغادرة نافذة الاختبار (${tabSwitches} مرات). يرجى البقاء في الصفحة حتى إتمام التسليم.`
                : `Notice: Leaving the exam tab detected (${tabSwitches} times). Please stay on the page.`}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setTabSwitches(0)}
            className="rounded px-2 py-0.5 text-xs text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-100"
          >
            {locale === "ar" ? "فهمت" : "Dismiss"}
          </button>
        </div>
      )}

      {lastMinute && (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {t.oneMinute}
        </p>
      )}

      {/* Overview grid */}
      <nav aria-label={t.overview} className="flex flex-wrap gap-2">
        {questions.map((x, i) => {
          const done = isAnswered(x, responses[x.id]);
          return (
            <button
              key={x.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index ? "step" : undefined}
              aria-label={`${t.question(i + 1, questions.length)}: ${done ? t.answered : t.unanswered}`}
              className={`min-h-[40px] min-w-[40px] rounded-[var(--radius-control)] border text-sm font-bold ${
                i === index
                  ? "border-primary bg-primary text-primary-ink"
                  : done
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-line bg-surface text-muted"
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>

      <section className="border-line bg-surface rounded-[var(--radius-card)] border p-5" aria-labelledby={`q-${q.id}`}>
        <p id={`q-${q.id}`} className="text-muted mb-3 text-xs font-bold">
          {t.question(index + 1, questions.length)}
        </p>
        <QuestionInput
          key={q.id}
          question={q}
          value={responses[q.id]}
          onChange={(v) => answer(q.id, v)}
          locale={locale}
          disabled={submitting}
        />
      </section>

      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIndex((i) => i - 1)}
          disabled={index === 0}
          className="border-line bg-surface text-ink min-h-[44px] rounded-[var(--radius-control)] border px-4 text-sm font-bold disabled:opacity-40"
        >
          {t.prev}
        </button>
        {index < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold"
          >
            {t.next}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-5 text-sm font-bold"
          >
            {t.submit}
          </button>
        )}
      </div>

      {index < questions.length - 1 && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="text-primary self-center text-sm font-bold underline-offset-4 hover:underline"
        >
          {t.submit}
        </button>
      )}

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
        >
          <div className="bg-surface w-full max-w-sm rounded-[var(--radius-card)] p-6 shadow-xl">
            <p id="confirm-submit" className="text-ink text-base font-bold">
              {t.confirmSubmit(unanswered)}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                disabled={submitting}
                className="border-line text-ink min-h-[44px] rounded-[var(--radius-control)] border px-4 text-sm font-bold"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="bg-primary text-primary-ink min-h-[44px] rounded-[var(--radius-control)] px-4 text-sm font-bold disabled:opacity-60"
              >
                {t.yesSubmit}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
