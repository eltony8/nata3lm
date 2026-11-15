"use client";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, CheckCircle2, Eye, Lightbulb, Loader2, Lock, Play, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/blocks/shared/Button";
import { cn } from "@/components/blocks/shared/cn";
import { autoBidi } from "@/components/blocks/shared/bidi";
import type { CheckResult } from "@/lib/labs/types";
import { TaskContext, useLab, type WorkspaceApi } from "./context";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Task layout is decided by the pieces themselves (not by inspecting children):
 *  - instructions render where they are,
 *  - a workspace (CodeLab, CircuitLab, …) portals itself into the workspace pane via <WorkspaceSlot>,
 *  - <Hint> and <Solution> show only when the task allows it.
 */
type SlotsValue = {
  target: HTMLElement | null;
  registerHint: (id: string) => void;
  unregisterHint: (id: string) => void;
  hintOrder: string[];
  hintsShown: number;
  setHasSolution: (v: boolean) => void;
  solutionShown: boolean;
  passed: boolean;
};
const SlotsContext = createContext<SlotsValue | null>(null);

/** Workspaces wrap their UI in this: it appears in the workspace pane (split) or under the instructions (inline). */
export function WorkspaceSlot({ children }: { children: React.ReactNode }) {
  const s = useContext(SlotsContext);
  if (!s) return <>{children}</>;
  return s.target ? createPortal(children, s.target) : null;
}

/** Progressive hint: <Hint>…</Hint> inside a <Task>. Shown one at a time, in the order they are written. */
export function Hint({ children }: { children: React.ReactNode }) {
  const s = useContext(SlotsContext);
  const id = useId();
  const { registerHint, unregisterHint } = s ?? {};
  useEffect(() => {
    registerHint?.(id);
    return () => unregisterHint?.(id);
  }, [id, registerHint, unregisterHint]);
  if (!s) return null;
  const i = s.hintOrder.indexOf(id);
  if (i < 0 || i >= s.hintsShown || s.passed) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="my-3 rounded-xl bg-[color-mix(in_srgb,var(--exam)_12%,var(--surface))] px-3 py-2 text-[15px] [&>*:last-child]:mb-0"
    >
      <b className="text-[var(--exam-ink)]">تلميح {i + 1}: </b>
      {children}
    </motion.div>
  );
}

/** Explanation of the solution: shown only after 2 failed attempts and a confirmation. */
export function Solution({ children }: { children: React.ReactNode }) {
  const s = useContext(SlotsContext);
  const setHas = s?.setHasSolution;
  useEffect(() => {
    setHas?.(true);
    return () => setHas?.(false);
  }, [setHas]);
  if (!s?.solutionShown) return null;
  return (
    <div className="border-line my-4 rounded-xl border border-dashed p-3 [&>*:last-child]:mb-0">
      <b className="mb-1 block">الحل</b>
      {children}
    </div>
  );
}

/** <Task id="not" title="ابني NOT من NAND"> instructions … <CircuitLab …/> <Hint>…</Hint> <Solution>…</Solution> </Task> */
export function Task({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const lab = useLab();
  const status = lab.statusOf(id);
  const selected = lab.mode === "inline" || lab.selectedId === id;
  const index = lab.tasks.findIndex((t) => t.id === id);
  const next = lab.tasks[index + 1];

  const [api, setApi] = useState<WorkspaceApi>({});
  const [result, setResult] = useState<CheckResult | null>(null);
  const [fails, setFails] = useState(0);
  const [hintOrder, setHintOrder] = useState<string[]>([]);
  const [hintsShown, setHintsShown] = useState(0);
  const [hasSolution, setHasSolution] = useState(false);
  const [solutionShown, setSolutionShown] = useState(false);
  const [busy, setBusy] = useState<"run" | "check" | null>(null);
  const [confirm, setConfirm] = useState<"solution" | "reset" | null>(null);
  const [inlineTarget, setInlineTarget] = useState<HTMLElement | null>(null);
  const [paneTarget, setPaneTarget] = useState<HTMLElement | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const taskKey = `${lab.labKey}/${id}`;

  const register = useCallback((a: WorkspaceApi) => setApi(a), []);
  const registerHint = useCallback((h: string) => setHintOrder((o) => (o.includes(h) ? o : [...o, h])), []);
  const unregisterHint = useCallback((h: string) => setHintOrder((o) => o.filter((x) => x !== h)), []);

  const { record, markPassed, showWorkspace, select } = lab;
  const handleResult = useCallback(
    (r: CheckResult) => {
      setResult(r);
      record({ attempt: true });
      if (r.passed) markPassed(id);
      else setFails((f) => f + 1);
      requestAnimationFrame(() => feedbackRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    },
    [record, markPassed, id],
  );

  const check = async () => {
    if (!api.check || busy) return;
    showWorkspace();
    setBusy("check");
    try {
      handleResult(await api.check());
    } finally {
      setBusy(null);
    }
  };
  const run = async () => {
    if (!api.run || busy) return;
    showWorkspace();
    setBusy("run");
    try {
      await api.run();
    } finally {
      setBusy(null);
    }
  };

  const passed = status === "passed";
  const taskCtx = useMemo(
    () => ({ taskKey, register, report: handleResult, passed }),
    [taskKey, register, handleResult, passed],
  );
  const slots: SlotsValue = {
    target: lab.mode === "split" ? paneTarget : inlineTarget,
    registerHint,
    unregisterHint,
    hintOrder,
    hintsShown,
    setHasSolution,
    solutionShown,
    passed,
  };
  const canShowSolution = fails >= 2 && !solutionShown && (hasSolution || !!api.showSolution);

  const actionBar = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted hidden text-sm lg:inline">
        مهمة {index + 1}: <b className="text-ink">{title}</b>
      </span>
      {api.run && (
        <Button variant="secondary" size="sm" onClick={run} disabled={!!busy}>
          {busy === "run" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}{" "}
          {api.runLabel ?? "شغّل"}
        </Button>
      )}
      {api.check && (
        <Button size="sm" onClick={check} disabled={!!busy}>
          {busy === "check" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} اتأكد
        </Button>
      )}
      <span className="ms-auto flex items-center gap-1">
        {canShowSolution && (
          <button
            type="button"
            onClick={() => setConfirm("solution")}
            className="text-muted hover:text-ink inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm"
          >
            <Eye className="size-4" aria-hidden="true" /> اعرض الحل
          </button>
        )}
        {api.reset && (
          <button
            type="button"
            onClick={() => setConfirm("reset")}
            className="text-muted hover:text-ink inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm"
            aria-label="ابدأ المهمة من الأول"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">من الأول</span>
          </button>
        )}
      </span>
    </div>
  );

  const feedback = (
    <div ref={feedbackRef} aria-live="polite" className="mt-3">
      <AnimatePresence mode="wait">
        {result && <Feedback key={`${result.passed}-${fails}`} result={result} />}
      </AnimatePresence>
      {passed && result?.passed && next && (
        <Button className="mt-3 w-full" onClick={() => select(next.id)}>
          المهمة اللي بعدها: {next.title} <ArrowLeft className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );

  return (
    <section
      id={`task-${id}`}
      className={cn(
        "border-line bg-surface my-5 rounded-2xl border transition-shadow",
        selected && "shadow-card border-[color-mix(in_srgb,var(--c)_40%,var(--line))]",
      )}
    >
      <button
        type="button"
        onClick={() => select(id)}
        disabled={status === "locked"}
        aria-expanded={selected}
        className="flex w-full items-center gap-3 p-4 text-start disabled:cursor-not-allowed"
      >
        <span
          className={cn(
            "grid size-9 flex-none place-items-center rounded-xl font-mono text-sm font-bold",
            passed
              ? "bg-signal text-signal-ink"
              : status === "current"
                ? "bg-subject-solid"
                : "bg-surface-2 text-muted",
          )}
        >
          {passed ? <Check className="size-5" /> : status === "locked" ? <Lock className="size-4" /> : index + 1}
        </span>
        <span className={cn("text-lg font-bold", status === "locked" && "text-muted")}>{title}</span>
        {status === "locked" && <span className="text-muted ms-auto text-xs">خلّص اللي قبلها الأول</span>}
      </button>

      {selected && (
        <TaskContext.Provider value={taskCtx}>
          <SlotsContext.Provider value={slots}>
            <div className="px-4 pb-4 [&>*:first-child]:mt-0">
              {children}
              {hintOrder.length > 0 && hintsShown < hintOrder.length && !passed && (
                <button
                  type="button"
                  onClick={() => {
                    setHintsShown((n) => n + 1);
                    record({ hint: true });
                  }}
                  className="text-accent-ink mt-2 inline-flex items-center gap-1.5 text-sm font-semibold"
                >
                  <Lightbulb className="size-4" aria-hidden="true" />
                  {hintsShown === 0 ? "عايز تلميح؟" : `تلميح كمان (${hintOrder.length - hintsShown} فاضلين)`}
                </button>
              )}
              {lab.mode === "inline" && (
                <div className="border-line mt-4 grid gap-3 border-t pt-4">
                  {actionBar}
                  <div ref={setInlineTarget} />
                  {feedback}
                </div>
              )}
            </div>
            {lab.mode === "split" &&
              lab.workspaceEl &&
              createPortal(
                <div>
                  <div ref={setPaneTarget} />
                  {feedback}
                </div>,
                lab.workspaceEl,
              )}
            {lab.mode === "split" && lab.actionsEl && createPortal(actionBar, lab.actionsEl)}
          </SlotsContext.Provider>
        </TaskContext.Provider>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "solution" ? "تعرض الحل؟" : "تبدأ المهمة من الأول؟"}
        body={
          confirm === "solution"
            ? "حاول تفهم الحل كويس وبعدين جرّب بنفسك. المهمة مش هتتحسب غير لما تعدّي الـ check."
            : "الشغل اللي عملته في المهمة دي هيتمسح."
        }
        confirmLabel={confirm === "solution" ? "اعرض الحل" : "امسح وابدأ"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "solution") {
            setSolutionShown(true);
            api.showSolution?.();
          } else {
            api.reset?.();
            setResult(null);
          }
          setConfirm(null);
        }}
      />
    </section>
  );
}

function Feedback({ result }: { result: CheckResult }) {
  const failed = result.details?.filter((d) => !d.ok) ?? [];
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={
        result.passed ? { opacity: 1, y: 0, scale: [1, 1.02, 1] } : { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
      }
      exit={{ opacity: 0 }}
      className={cn(
        "rounded-2xl border p-3 text-[15px]",
        result.passed
          ? "border-emerald-500/50 bg-[color-mix(in_srgb,var(--tip)_12%,var(--surface))]"
          : "border-rose-500/50 bg-[color-mix(in_srgb,var(--mistake)_9%,var(--surface))]",
      )}
    >
      <p className="flex items-center gap-2 font-semibold">
        {result.passed ? (
          <CheckCircle2 className="size-5 flex-none text-emerald-500" aria-hidden="true" />
        ) : (
          <XCircle className="size-5 flex-none text-rose-500" aria-hidden="true" />
        )}
        <span>{autoBidi(result.message)}</span>
      </p>
      {failed.length > 0 && (
        <ul className="mt-2 grid gap-1.5" dir="ltr">
          {failed.slice(0, 4).map((d, i) => (
            <li key={i} className="bg-surface rounded-xl px-3 py-2 font-mono text-[13px]">
              <div className="font-semibold">{d.label}</div>
              {d.note && (
                <div dir="rtl" className="text-muted font-sans">
                  {d.note}
                </div>
              )}
              {d.expected !== undefined && (
                <div>
                  <span className="text-muted">expected: </span>
                  <span className="whitespace-pre-wrap">{d.expected}</span>
                </div>
              )}
              {d.got !== undefined && (
                <div>
                  <span className="text-muted">got: </span>
                  <span className="whitespace-pre-wrap">{d.got || "(empty)"}</span>
                </div>
              )}
            </li>
          ))}
          {failed.length > 4 && <li className="text-muted text-xs">+ {failed.length - 4} more</li>}
        </ul>
      )}
    </motion.div>
  );
}
