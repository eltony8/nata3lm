"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { answerQuestion, askQuestion, setQaHidden } from "@/server/modules/engagement/controller/engagement.controller";

const errorText = (code: string, ar: boolean) =>
  code === "qa.too_many"
    ? ar
      ? "وصلت لحد الأسئلة النهارده (20). جرّب بكرة."
      : "Daily question limit reached (20). Try tomorrow."
    : code === "invalid"
      ? ar
        ? "اكتب 3 حروف على الأقل."
        : "Write at least 3 characters."
      : ar
        ? "حصلت مشكلة، جرّب تاني."
        : "Something went wrong. Try again.";

/** Ask a question (enrolled students and staff) or reply (staff, or the question's author). */
export function QaForm({
  locale,
  mode,
  lessonId,
  questionId,
}: {
  locale: string;
  mode: "ask" | "reply";
  lessonId?: string;
  questionId?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = mode === "ask" ? (ar ? "اسأل في الدرس ده" : "Ask about this lesson") : ar ? "اكتب رد" : "Write a reply";

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const res = mode === "ask" ? await askQuestion(lessonId!, text) : await answerQuestion(questionId!, text);
        setBusy(false);
        if (!res.ok) return setError(errorText(res.error, ar));
        setText("");
        router.refresh();
      }}
    >
      <label className="text-ink text-sm font-bold">
        {label}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={mode === "ask" ? 3 : 2}
          maxLength={4000}
          required
          minLength={3}
          className="border-line bg-surface text-ink mt-1 w-full rounded-[var(--radius-control)] border p-3 text-sm font-normal"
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
        className="bg-primary text-primary-ink min-h-[40px] self-start rounded-[var(--radius-control)] px-4 text-sm font-bold disabled:opacity-60"
      >
        {mode === "ask" ? (ar ? "ابعت السؤال" : "Post question") : ar ? "رد" : "Reply"}
      </button>
    </form>
  );
}

/** Hide/unhide a question or answer (course staff and admins, RULE-013). */
export function HideButton({
  locale,
  target,
  id,
  hidden,
}: {
  locale: string;
  target: "question" | "answer";
  id: string;
  hidden: boolean;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-muted hover:text-ink text-xs font-bold"
      onClick={async () => {
        const res = await setQaHidden({ target, id, hidden: !hidden });
        if (res.ok) router.refresh();
      }}
    >
      {hidden ? (ar ? "أظهر" : "Unhide") : ar ? "اخفي" : "Hide"}
    </button>
  );
}
