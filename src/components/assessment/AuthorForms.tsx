"use client";

import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import {
  deleteQuestionAction,
  saveAssessmentAction,
  saveQuestionAction,
} from "@/server/modules/assessments/controller/assessments.controller";
import { assessmentText, errorText } from "./text";

const input =
  "border-line bg-surface text-ink min-h-[44px] w-full rounded-[var(--radius-control)] border px-3 text-sm aria-[invalid=true]:border-rose-500";
const btn =
  "bg-primary text-primary-ink inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] px-5 text-sm font-bold disabled:opacity-60";
const ghost =
  "border-line text-ink inline-flex min-h-[40px] items-center justify-center rounded-[var(--radius-control)] border px-3 text-sm font-bold";

type Fields = Record<string, string>;

/** Locale for the field error text, so every Field doesn't need it as a prop. */
const LocaleContext = createContext<Locale>("ar");

function Field({
  label,
  name,
  fields,
  children,
}: {
  label: string;
  name: string;
  fields: Fields;
  children: React.ReactNode;
}) {
  const t = assessmentText(useContext(LocaleContext));
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-ink font-bold">{label}</span>
      {children}
      {fields[name] && (
        <span role="alert" className="text-xs text-rose-700 dark:text-rose-300">
          {t.fieldError} ({fields[name]})
        </span>
      )}
    </label>
  );
}

/* ───────────── Assessment settings ───────────── */

export type AssessmentSettings = {
  id?: string;
  kind: "quiz" | "exam" | "assignment";
  titleAr: string;
  titleEn: string;
  instructionsAr: string;
  timeLimitSec: number | null;
  maxAttempts: number | null;
  opensAt: string | null;
  closesAt: string | null;
  passBps: number;
  showAnswers: "never" | "after_submit" | "after_close";
  maxScore: number | null;
  published: boolean;
};

/** ISO → value for <input type="datetime-local"> in the device's time zone. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AssessmentSettingsForm({
  locale,
  courseId,
  initial,
}: {
  locale: Locale;
  courseId: string;
  initial?: AssessmentSettings;
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [kind, setKind] = useState<AssessmentSettings["kind"]>(initial?.kind ?? "quiz");
  const [fields, setFields] = useState<Fields>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => {
      const v = String(f.get(k) ?? "").trim();
      return v === "" ? null : Number(v);
    };
    const date = (k: string) => {
      const v = String(f.get(k) ?? "");
      return v ? new Date(v).toISOString() : null;
    };
    const minutes = num("timeLimit");
    const pass = num("passPercent");
    const payload = {
      courseId,
      kind,
      titleAr: String(f.get("titleAr") ?? ""),
      titleEn: String(f.get("titleEn") ?? ""),
      instructionsAr: String(f.get("instructionsAr") ?? ""),
      timeLimitSec: kind === "assignment" || minutes === null ? null : Math.round(minutes * 60),
      maxAttempts: kind === "assignment" ? null : num("maxAttempts"),
      opensAt: date("opensAt"),
      closesAt: date("closesAt"),
      passBps: pass === null ? 5000 : Math.round(pass * 100),
      showAnswers: String(f.get("showAnswers") ?? "after_submit"),
      maxScore: kind === "assignment" ? num("maxScore") : null,
      published: f.get("published") === "on",
    };
    setBusy(true);
    setFields({});
    setError(null);
    setSaved(false);
    const res = await saveAssessmentAction(payload, initial?.id);
    setBusy(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      setError(errorText(t, res.error));
      return;
    }
    if (!initial?.id) router.push(`/${locale}/teach/courses/${courseId}/assessments/${res.data.id}`);
    else {
      setSaved(true);
      router.refresh();
    }
  };

  return (
    <LocaleContext value={locale}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {!initial?.id ? (
          <Field label={t.type} name="kind" fields={fields}>
            <select className={input} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              <option value="quiz">{t.kind.quiz}</option>
              <option value="exam">{t.kind.exam}</option>
              <option value="assignment">{t.kind.assignment}</option>
            </select>
          </Field>
        ) : (
          <p className="text-ink text-sm font-bold sm:col-span-2">
            {t.type}: {t.kind[kind]}
          </p>
        )}
        <Field label={t.titleAr} name="titleAr" fields={fields}>
          <input
            name="titleAr"
            defaultValue={initial?.titleAr}
            className={input}
            required
            aria-invalid={!!fields.titleAr}
            dir="rtl"
          />
        </Field>
        <Field label={t.titleEn} name="titleEn" fields={fields}>
          <input
            name="titleEn"
            defaultValue={initial?.titleEn}
            className={input}
            required
            aria-invalid={!!fields.titleEn}
            dir="ltr"
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t.instructions} name="instructionsAr" fields={fields}>
            <textarea
              name="instructionsAr"
              defaultValue={initial?.instructionsAr}
              rows={3}
              className={`${input} py-2`}
              dir="rtl"
            />
          </Field>
        </div>
        {kind !== "assignment" && (
          <>
            <Field label={t.timeLimit} name="timeLimitSec" fields={fields}>
              <input
                name="timeLimit"
                type="number"
                min={1}
                max={360}
                inputMode="numeric"
                defaultValue={initial?.timeLimitSec ? Math.round(initial.timeLimitSec / 60) : ""}
                required={kind === "exam"}
                aria-invalid={!!fields.timeLimitSec}
                className={input}
              />
            </Field>
            <Field label={t.maxAttempts} name="maxAttempts" fields={fields}>
              <input
                name="maxAttempts"
                type="number"
                min={1}
                max={20}
                inputMode="numeric"
                defaultValue={initial?.maxAttempts ?? (kind === "exam" ? 1 : "")}
                className={input}
              />
            </Field>
            <Field label={t.passPercent} name="passBps" fields={fields}>
              <input
                name="passPercent"
                type="number"
                min={0}
                max={100}
                defaultValue={initial ? initial.passBps / 100 : 50}
                className={input}
              />
            </Field>
            <Field label={t.showAnswers} name="showAnswers" fields={fields}>
              <select name="showAnswers" defaultValue={initial?.showAnswers ?? "after_submit"} className={input}>
                {(["after_submit", "after_close", "never"] as const).map((o) => (
                  <option key={o} value={o}>
                    {t.showAnswersOpts[o]}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
        {kind === "assignment" && (
          <Field label={t.maxScore} name="maxScore" fields={fields}>
            <input
              name="maxScore"
              type="number"
              min={1}
              max={1000}
              defaultValue={initial?.maxScore ?? 10}
              aria-invalid={!!fields.maxScore}
              className={input}
            />
          </Field>
        )}
        <Field label={t.opensAt} name="opensAt" fields={fields}>
          <input
            name="opensAt"
            type="datetime-local"
            defaultValue={toLocalInput(initial?.opensAt ?? null)}
            className={input}
          />
        </Field>
        <Field label={kind === "assignment" ? t.deadline : t.closesAt} name="closesAt" fields={fields}>
          <input
            name="closesAt"
            type="datetime-local"
            defaultValue={toLocalInput(initial?.closesAt ?? null)}
            aria-invalid={!!fields.closesAt}
            className={input}
          />
        </Field>
        <label className="flex min-h-[44px] items-center gap-3 text-sm sm:col-span-2">
          <input name="published" type="checkbox" defaultChecked={initial?.published ?? false} className="size-5" />
          <span className="text-ink font-bold">{t.published}</span>
        </label>
        {error && (
          <p role="alert" className="text-sm font-bold text-rose-700 sm:col-span-2 dark:text-rose-300">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm font-bold text-emerald-700 sm:col-span-2 dark:text-emerald-300">
            ✓ {t.saved}
          </p>
        )}
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className={btn}>
            {initial?.id ? t.save : t.create}
          </button>
        </div>
      </form>
    </LocaleContext>
  );
}

/* ───────────── Questions ───────────── */

type QType = "single" | "multiple" | "truefalse" | "order" | "match" | "fill";

export type AuthorQuestion = {
  id: string;
  type: QType;
  promptEn: string;
  promptAr: string;
  explanationAr: string;
  points: number;
  data: Record<string, unknown>;
  answer: unknown;
};

const lines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

/** Builds `data` + `answer` for the server from the editor's simple fields. */
function buildPayload(type: QType, f: FormData) {
  const get = (k: string) => String(f.get(k) ?? "");
  switch (type) {
    case "single":
      return { data: { options: lines(get("options")) }, answer: Number(get("correct") || 0) };
    case "multiple":
      return { data: { options: lines(get("options")) }, answer: f.getAll("correctMany").map(Number) };
    case "truefalse":
      return { data: {}, answer: get("correctTf") === "true" };
    case "order": {
      const items = lines(get("items"));
      return { data: { items }, answer: items.map((_, i) => i) };
    }
    case "match": {
      const left = lines(get("left"));
      const right = lines(get("right"));
      return { data: { left, right }, answer: left.map((_, i) => i) };
    }
    case "fill":
      return { data: { template: get("template") }, answer: lines(get("accepted")) };
  }
}

export function QuestionEditor({
  locale,
  assessmentId,
  question,
  onDone,
}: {
  locale: Locale;
  assessmentId: string;
  question?: AuthorQuestion;
  onDone: () => void;
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [type, setType] = useState<QType>(question?.type ?? "single");
  const [options, setOptions] = useState<string>(
    question && (question.type === "single" || question.type === "multiple")
      ? ((question.data.options as string[]) ?? []).join("\n")
      : "",
  );
  const [fields, setFields] = useState<Fields>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const optionList = lines(options);
  const a = question?.answer;
  const d = question?.data ?? {};

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data, answer } = buildPayload(type, f);
    setBusy(true);
    setFields({});
    setError(null);
    const res = await saveQuestionAction(
      assessmentId,
      {
        type,
        promptEn: String(f.get("promptEn") ?? ""),
        promptAr: String(f.get("promptAr") ?? ""),
        explanationAr: String(f.get("explanationAr") ?? ""),
        points: Number(f.get("points") || 1),
        data,
        answer,
      },
      question?.id,
    );
    setBusy(false);
    if (!res.ok) {
      setFields(res.fields ?? {});
      setError(errorText(t, res.error));
      return;
    }
    router.refresh();
    onDone();
  };

  return (
    <LocaleContext value={locale}>
      <form
        onSubmit={submit}
        className="border-primary bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border-2 p-4"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.type} name="type" fields={fields}>
            <select
              className={input}
              value={type}
              onChange={(e) => setType(e.target.value as QType)}
              disabled={!!question}
            >
              {(Object.keys(t.types) as QType[]).map((k) => (
                <option key={k} value={k}>
                  {t.types[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.points} name="points" fields={fields}>
            <input
              name="points"
              type="number"
              min={1}
              max={100}
              defaultValue={question?.points ?? 1}
              className={input}
            />
          </Field>
        </div>
        <Field label={t.promptEn} name="promptEn" fields={fields}>
          <textarea
            name="promptEn"
            defaultValue={question?.promptEn}
            rows={2}
            dir="ltr"
            className={`${input} py-2`}
            aria-invalid={!!fields.promptEn}
          />
        </Field>
        <Field label={t.promptAr} name="promptAr" fields={fields}>
          <textarea
            name="promptAr"
            defaultValue={question?.promptAr}
            rows={2}
            dir="rtl"
            className={`${input} py-2`}
            aria-invalid={!!fields.promptAr}
          />
        </Field>

        {(type === "single" || type === "multiple") && (
          <>
            <Field label={t.options} name="data.options" fields={fields}>
              <textarea
                name="options"
                value={options}
                onChange={(e) => setOptions(e.target.value)}
                rows={4}
                dir="ltr"
                className={`${input} py-2`}
                aria-invalid={!!fields["data.options"]}
              />
            </Field>
            {type === "single" ? (
              <Field label={t.correctOption} name="answer" fields={fields}>
                <select name="correct" defaultValue={typeof a === "number" ? a : 0} className={input} dir="ltr">
                  {optionList.map((o, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {o}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <fieldset className="flex flex-col gap-2 text-sm">
                <legend className="text-ink mb-1 font-bold">{t.correctOptions}</legend>
                {optionList.map((o, i) => (
                  <label key={i} className="flex min-h-[40px] items-center gap-2" dir="ltr">
                    <input
                      type="checkbox"
                      name="correctMany"
                      value={i}
                      defaultChecked={Array.isArray(a) && (a as number[]).includes(i)}
                      className="size-4"
                    />
                    {o}
                  </label>
                ))}
                {fields.answer && (
                  <span role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                    {t.fieldError}
                  </span>
                )}
              </fieldset>
            )}
          </>
        )}
        {type === "truefalse" && (
          <Field label={t.correctTf} name="answer" fields={fields}>
            <select name="correctTf" defaultValue={a === false ? "false" : "true"} className={input}>
              <option value="true">{t.trueLabel}</option>
              <option value="false">{t.falseLabel}</option>
            </select>
          </Field>
        )}
        {type === "order" && (
          <Field label={t.items} name="data.items" fields={fields}>
            <textarea
              name="items"
              rows={4}
              dir="ltr"
              className={`${input} py-2`}
              aria-invalid={!!fields["data.items"]}
              defaultValue={
                Array.isArray(a) && Array.isArray(d.items)
                  ? (a as number[]).map((i) => (d.items as string[])[i]).join("\n")
                  : ""
              }
            />
          </Field>
        )}
        {type === "match" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.left} name="data.left" fields={fields}>
              <textarea
                name="left"
                rows={4}
                dir="ltr"
                className={`${input} py-2`}
                aria-invalid={!!fields["data.left"]}
                defaultValue={Array.isArray(d.left) ? (d.left as string[]).join("\n") : ""}
              />
            </Field>
            <Field label={t.right} name="data.right" fields={fields}>
              <textarea
                name="right"
                rows={4}
                dir="ltr"
                className={`${input} py-2`}
                aria-invalid={!!fields["data.right"]}
                defaultValue={
                  Array.isArray(a) && Array.isArray(d.right)
                    ? (a as number[]).map((i) => (d.right as string[])[i]).join("\n")
                    : ""
                }
              />
            </Field>
          </div>
        )}
        {type === "fill" && (
          <>
            <Field label={t.template} name="data.template" fields={fields}>
              <input
                name="template"
                dir="ltr"
                defaultValue={typeof d.template === "string" ? d.template : ""}
                className={input}
                aria-invalid={!!fields["data.template"]}
              />
            </Field>
            <Field label={t.accepted} name="answer" fields={fields}>
              <textarea
                name="accepted"
                rows={3}
                dir="ltr"
                className={`${input} py-2`}
                aria-invalid={!!fields.answer}
                defaultValue={Array.isArray(a) ? (a as string[]).join("\n") : ""}
              />
            </Field>
          </>
        )}

        <Field label={t.explanationAr} name="explanationAr" fields={fields}>
          <textarea
            name="explanationAr"
            defaultValue={question?.explanationAr}
            rows={2}
            dir="rtl"
            className={`${input} py-2`}
            aria-invalid={!!fields.explanationAr}
          />
        </Field>
        {error && (
          <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={btn}>
            {t.save}
          </button>
          <button type="button" onClick={onDone} className={ghost}>
            {t.cancel}
          </button>
        </div>
      </form>
    </LocaleContext>
  );
}

export function QuestionList({
  locale,
  assessmentId,
  questions,
}: {
  locale: Locale;
  assessmentId: string;
  questions: AuthorQuestion[];
}) {
  const t = assessmentText(locale);
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {questions.map((q, i) =>
          editing === q.id ? (
            <li key={q.id}>
              <QuestionEditor
                locale={locale}
                assessmentId={assessmentId}
                question={q}
                onDone={() => setEditing(null)}
              />
            </li>
          ) : (
            <li
              key={q.id}
              className="border-line bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-1">
                <span className="text-muted text-xs font-bold">
                  {i + 1}. {t.types[q.type]} · {t.points}: {q.points}
                </span>
                <span className="text-ink text-sm font-bold" dir="ltr">
                  {q.promptEn}
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" className={ghost} onClick={() => setEditing(q.id)}>
                  {t.editQuestion}
                </button>
                <button
                  type="button"
                  className={`${ghost} text-rose-700 dark:text-rose-300`}
                  onClick={async () => {
                    if (!window.confirm(t.confirmDelete)) return;
                    const res = await deleteQuestionAction(q.id);
                    if (res.ok) router.refresh();
                    else setError(errorText(t, res.error));
                  }}
                >
                  {t.deleteQuestion}
                </button>
              </div>
            </li>
          ),
        )}
      </ol>
      {error && (
        <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {editing === "new" ? (
        <QuestionEditor locale={locale} assessmentId={assessmentId} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className={`${btn} self-start`} onClick={() => setEditing("new")}>
          + {t.addQuestion}
        </button>
      )}
    </div>
  );
}
