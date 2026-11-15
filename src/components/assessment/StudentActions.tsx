"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import {
  startAttemptAction,
  submitAssignmentAction,
  submissionFileUrlAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import { finishUpload, startUpload } from "@/server/modules/lessons/controller/lessons.controller";
import { assessmentText, errorText } from "./text";

const btn =
  "bg-primary text-primary-ink inline-flex min-h-[48px] items-center justify-center rounded-[var(--radius-control)] px-6 text-sm font-black disabled:opacity-60";

/** "Start" / "Resume": creates or resumes the attempt on the server, then opens the exam screen. */
export function StartAttemptButton({
  locale,
  assessmentId,
  resume,
}: {
  locale: Locale;
  assessmentId: string;
  resume: boolean;
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className={btn}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await startAttemptAction(assessmentId);
          if (res.ok) router.push(`/${locale}/app/exams/${res.data.attemptId}`);
          else {
            setBusy(false);
            setError(errorText(t, res.error));
          }
        }}
      >
        {resume ? t.resume : t.start}
      </button>
      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.zip,.txt,.py,application/pdf,image/png,image/jpeg,application/zip,text/plain";

/** Assignment upload (file and/or text). Resubmitting is allowed until it's graded. */
export function AssignmentForm({
  locale,
  assessmentId,
  hasSubmission,
}: {
  locale: Locale;
  assessmentId: string;
  hasSubmission: boolean;
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "uploading" | "sending">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file && !text.trim()) return setError(t.needFileOrText);
    let fileId: string | undefined;
    if (file) {
      setStatus("uploading");
      const mime = file.type || (file.name.endsWith(".py") ? "text/x-python" : "application/octet-stream");
      const up = await startUpload({ purpose: "submission", name: file.name, mime, size: file.size });
      if (!up.ok) {
        setStatus("idle");
        return setError(errorText(t, up.error));
      }
      const put = await fetch(up.data.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": mime } });
      if (!put.ok) {
        setStatus("idle");
        return setError(t.errors.generic);
      }
      const done = await finishUpload(up.data.fileId);
      if (!done.ok) {
        setStatus("idle");
        return setError(errorText(t, done.error));
      }
      fileId = up.data.fileId;
    }
    setStatus("sending");
    const res = await submitAssignmentAction(assessmentId, { fileId, text: text.trim() || undefined });
    setStatus("idle");
    if (!res.ok) return setError(errorText(t, res.error));
    setFile(null);
    setText("");
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm">
        <span className="text-ink font-bold">{t.uploadFile}</span>
        <input
          type="file"
          accept={ACCEPT}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="border-line bg-surface text-ink file:bg-surface-2 file:text-ink rounded-[var(--radius-control)] border p-2 text-sm file:me-3 file:rounded-[var(--radius-control)] file:border-0 file:px-3 file:py-2"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm">
        <span className="text-ink font-bold">{t.answerText}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          maxLength={20000}
          className="border-line bg-surface text-ink rounded-[var(--radius-control)] border p-3 text-sm"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <button type="submit" className={btn} disabled={status !== "idle"}>
        {status === "uploading" ? t.uploading : hasSubmission ? t.resubmit : t.submitAssignment}
      </button>
    </form>
  );
}

/** Opens a submission's file through a short-lived signed link. */
export function SubmissionFileButton({
  locale,
  submissionId,
  label,
}: {
  locale: Locale;
  submissionId: string;
  label?: string;
}) {
  const t = assessmentText(locale);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className="text-primary text-sm font-bold underline-offset-4 hover:underline"
        onClick={async () => {
          const res = await submissionFileUrlAction(submissionId);
          if (res.ok) window.open(res.data, "_blank", "noopener,noreferrer");
          else setError(errorText(t, res.error));
        }}
      >
        {label ?? t.viewFile}
      </button>
      {error && (
        <span role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {error}
        </span>
      )}
    </span>
  );
}
