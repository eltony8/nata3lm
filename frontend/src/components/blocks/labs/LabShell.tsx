"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, Check, Lock, PartyPopper, Wrench } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";
import { isComplete, markSectionComplete } from "@/lib/labs/progress";
import { useProgress } from "@/lib/labs/use-progress";
import { formatDuration } from "@/components/blocks/shared/format";
import { LabContext, type LabContextValue, type TaskInfo, type TaskStatus } from "./context";

type Props = {
  labKey: string;
  tasks: TaskInfo[];
  /** "split": the lab page; "inline": demos inside the playground */
  mode?: "split" | "inline";
  /** demos: every task is open (no locking) */
  unlockAll?: boolean;
  backHref?: string;
  end?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Lab workspace page.
 * Desktop: instructions | resizable divider | workspace. Mobile: tabs "التعليمات" / "الشغل" + a fixed action bar.
 * The next task unlocks only after the current one passes; progress is saved through lib/progress.
 */
export function LabShell({ labKey, tasks, mode = "split", unlockAll = false, backHref, end, children }: Props) {
  const progress = useProgress();
  const keyOf = useCallback((id: string) => `${labKey}/${id}`, [labKey]);
  const passed = useMemo(() => tasks.map((t) => isComplete(progress, keyOf(t.id))), [tasks, progress, keyOf]);
  const currentIndex = passed.findIndex((p) => !p);
  const allDone = currentIndex === -1;

  const [chosen, setChosen] = useState<string | null>(null);
  const selectedId = chosen ?? (allDone ? (tasks.at(-1)?.id ?? null) : tasks[currentIndex].id);
  const [tab, setTab] = useState<"instructions" | "work">("instructions");
  const [ratio, setRatio] = useState(0.45);
  const [workspaceEl, setWorkspaceEl] = useState<HTMLElement | null>(null);
  const [actionsEl, setActionsEl] = useState<HTMLElement | null>(null);
  const stats = useRef({ attempts: 0, hints: 0, started: 0 });
  const [celebrate, setCelebrate] = useState<{
    attempts: number;
    hints: number;
    ms: number;
  } | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    stats.current.started = Date.now();
  }, []);

  const statusOf = useCallback(
    (id: string): TaskStatus => {
      const i = tasks.findIndex((t) => t.id === id);
      return passed[i] ? "passed" : unlockAll || i === currentIndex ? "current" : "locked";
    },
    [tasks, passed, currentIndex, unlockAll],
  );

  const markPassed = useCallback(
    (id: string) => {
      markSectionComplete(keyOf(id));
      const remaining = tasks.filter((t) => t.id !== id && !passed[tasks.findIndex((x) => x.id === t.id)]);
      // stay on this task so the student sees the success; it offers "next task"
      setChosen(id);
      if (remaining.length === 0) {
        markSectionComplete(labKey);
        setCelebrate({
          attempts: stats.current.attempts,
          hints: stats.current.hints,
          ms: Date.now() - stats.current.started,
        });
        if (!reduce)
          import("canvas-confetti").then(({ default: confetti }) =>
            confetti({
              particleCount: 160,
              spread: 90,
              origin: { y: 0.6 },
              colors: ["#4F46E5", "#8B5CF6", "#06B6D4", "#22D3EE", "#F59E0B"],
            }),
          );
      }
    },
    [keyOf, tasks, passed, labKey, reduce],
  );

  const ctx: LabContextValue = {
    labKey,
    tasks,
    mode,
    statusOf,
    selectedId,
    select: (id) => {
      if (statusOf(id) === "locked") return;
      setChosen(id);
    },
    workspaceEl,
    actionsEl,
    markPassed,
    record: ({ attempt, hint }) => {
      if (attempt) stats.current.attempts++;
      if (hint) stats.current.hints++;
    },
    showWorkspace: () => setTab("work"),
  };

  const doneCount = passed.filter(Boolean).length;

  if (mode === "inline") {
    return <LabContext.Provider value={ctx}>{children}</LabContext.Provider>;
  }

  return (
    <LabContext.Provider value={ctx}>
      {/* task stepper */}
      <ol className="mb-4 flex flex-wrap items-center gap-2" aria-label="مهام اللاب">
        {tasks.map((t, i) => {
          const st = statusOf(t.id);
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => ctx.select(t.id)}
                disabled={st === "locked"}
                aria-current={selectedId === t.id ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition-colors",
                  st === "passed" && "border-signal/60 bg-[color-mix(in_srgb,var(--signal)_12%,var(--surface))]",
                  st === "current" && "bg-surface border-[var(--c)]",
                  st === "locked" && "border-line text-muted cursor-not-allowed",
                  selectedId === t.id && "ring-2 ring-[color-mix(in_srgb,var(--c)_40%,transparent)]",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center rounded-md font-mono text-xs",
                    st === "passed"
                      ? "bg-signal text-signal-ink"
                      : st === "current"
                        ? "bg-subject-solid"
                        : "bg-surface-2",
                  )}
                >
                  {st === "passed" ? (
                    <Check className="size-3.5" />
                  ) : st === "locked" ? (
                    <Lock className="size-3" />
                  ) : (
                    i + 1
                  )}
                </span>
                {t.title}
              </button>
            </li>
          );
        })}
        <li className="text-muted ms-auto text-sm">
          {doneCount} من {tasks.length}
        </li>
      </ol>

      <AnimatePresence>
        {(celebrate || allDone) && (
          <motion.section
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="border-signal/50 shadow-card mb-6 rounded-3xl border bg-[color-mix(in_srgb,var(--signal)_10%,var(--surface))] p-5 md:p-6"
            aria-live="polite"
          >
            <div className="flex items-center gap-3">
              <span className="bg-signal text-signal-ink glow-signal grid size-12 place-items-center rounded-2xl">
                <PartyPopper className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-bold">خلّصت اللاب 🎉</h2>
                <p className="text-muted text-sm">
                  {tasks.length} مهام
                  {celebrate && (
                    <>
                      {" "}
                      · {celebrate.attempts} محاولة · {celebrate.hints} تلميح ·{" "}
                      <bdi>{formatDuration(celebrate.ms)}</bdi>
                    </>
                  )}
                </p>
              </div>
              {backHref && (
                <a href={backHref} className="text-accent-ink ms-auto text-sm font-semibold hover:underline">
                  ارجع للمادة
                </a>
              )}
            </div>
            {end}
          </motion.section>
        )}
      </AnimatePresence>

      {/* mobile tabs */}
      <div
        role="tablist"
        className="border-line bg-surface-2 sticky top-16 z-20 mb-3 flex rounded-2xl border p-1 lg:hidden"
      >
        {(
          [
            ["instructions", "التعليمات", BookOpen],
            ["work", "الشغل", Wrench],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-sm font-semibold",
              tab === k ? "bg-surface shadow-card" : "text-muted",
            )}
          >
            <Icon className="size-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div
        className="lab-grid gap-0 pb-24 lg:grid lg:pb-0"
        style={
          {
            "--lab-cols": `minmax(0, ${ratio}fr) 14px minmax(0, ${1 - ratio}fr)`,
          } as React.CSSProperties
        }
      >
        <div className={cn("min-w-0 lg:block", tab === "instructions" ? "block" : "hidden")}>{children}</div>
        <Divider ratio={ratio} setRatio={setRatio} />
        <div className="min-w-0">
          <div className="lg:sticky lg:top-20">
            {/* the action bar is fixed to the bottom on mobile (visible on both tabs), inline on desktop */}
            <div
              ref={setActionsEl}
              className="border-line glass fixed inset-x-0 bottom-0 z-30 border-t px-4 py-3 empty:hidden lg:static lg:mb-3 lg:rounded-2xl lg:border lg:px-3 lg:py-2"
            />
            <div ref={setWorkspaceEl} className={cn("lg:block", tab === "work" ? "block" : "hidden")} />
          </div>
        </div>
      </div>
    </LabContext.Provider>
  );
}

/** Drag (or arrow keys) to resize the two panes on desktop. */
function Divider({ ratio, setRatio }: { ratio: number; setRatio: (r: number) => void }) {
  const clamp = (r: number) => Math.min(0.7, Math.max(0.3, r));
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="غيّر عرض الجزئين"
      aria-valuemin={30}
      aria-valuemax={70}
      aria-valuenow={Math.round(ratio * 100)}
      tabIndex={0}
      onKeyDown={(e) => {
        // RTL: the instructions are on the right, so ArrowLeft makes them wider
        if (e.key === "ArrowLeft") setRatio(clamp(ratio + 0.05));
        if (e.key === "ArrowRight") setRatio(clamp(ratio - 0.05));
      }}
      onPointerDown={(e) => {
        const grid = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        const move = (ev: PointerEvent) => setRatio(clamp((grid.right - ev.clientX) / grid.width));
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
      }}
      className="group hidden cursor-col-resize touch-none justify-center lg:flex"
    >
      <span className="bg-line group-hover:bg-violet group-focus-visible:bg-violet my-2 w-1 rounded-full transition-colors" />
    </div>
  );
}
