"use client";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import { buildDsSteps, checkDsStep, type DsOp, type DsState, type DsStructure } from "@/lib/labs/ds";
import { useSavedWork } from "@/lib/labs/storage";
import { treeLayout } from "@/lib/viz/ds";
import type { Probing } from "@/lib/viz/hash";
import { useTask, useWorkspace } from "./context";
import { WorkspaceSlot } from "./Task";

/**
 * <DsLab structure="hash-table" size={7} probing="linear" ops={[{ op: "insert", value: 17 }, …]} />
 * The student performs each operation by clicking where it happens. Wrong clicks count as attempts.
 */
export function DsLab({
  structure,
  ops,
  initial = [],
  size = 7,
  probing = "linear",
}: {
  structure: DsStructure;
  ops: DsOp[];
  initial?: number[];
  size?: number;
  probing?: Probing;
}) {
  const { taskKey, report, passed } = useTask();
  const steps = useMemo(
    () => buildDsSteps(structure, ops, { size, probing, initial }),
    [structure, ops, size, probing, initial],
  );
  const [stepIndex, setStepIndex, reset] = useSavedWork(`${taskKey}:ds`, 0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const done = passed || stepIndex >= steps.length;
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const state = done ? steps.at(-1)!.after : step.before;

  useWorkspace({
    showSolution: () => setReveal(true),
    reset: () => {
      reset();
      setWrong(null);
      setReveal(false);
    },
  });

  const click = (target: string) => {
    if (done) return;
    const r = checkDsStep(step, target);
    if (!r.passed) {
      setWrong(target);
      report({ passed: false, message: r.message });
      return;
    }
    setWrong(null);
    setReveal(false);
    const nextIndex = stepIndex + 1;
    setStepIndex(nextIndex);
    if (nextIndex >= steps.length)
      report({ passed: true, message: `عملت كل الخطوات صح (${steps.length}/${steps.length}) 🎉` });
  };

  const props = {
    onClick: click,
    wrong,
    correct: reveal && !done ? step.correct : null,
    disabled: done,
  };

  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted">
            خطوة {Math.min(stepIndex + 1, steps.length)} من {steps.length}
          </span>
          <div className="bg-surface-2 h-1.5 w-32 overflow-hidden rounded-full" aria-hidden="true">
            <motion.div
              className="bg-brand h-full"
              animate={{ width: `${(Math.min(stepIndex, steps.length) / steps.length) * 100}%` }}
            />
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={done ? "done" : stepIndex}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl bg-[color-mix(in_srgb,var(--c)_9%,var(--surface))] p-3 font-semibold"
          >
            {done ? "خلّصت كل الخطوات ✓" : step.prompt}
          </motion.p>
        </AnimatePresence>
        <div className="border-line bg-surface rounded-2xl border p-3">
          <StateView state={state} structure={structure} {...props} />
        </div>
        {reveal && !done && <p className="text-muted text-sm">المكان الصح منوّر بخط متقطع.</p>}
      </div>
    </WorkspaceSlot>
  );
}

type ViewProps = {
  onClick: (t: string) => void;
  wrong: string | null;
  correct: string | null;
  disabled: boolean;
};

function Target({
  id,
  children,
  className,
  ...p
}: ViewProps & { id: string; children?: React.ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      disabled={p.disabled}
      onClick={() => p.onClick(id)}
      whileTap={{ scale: 0.92 }}
      animate={p.wrong === id ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
      className={cn(
        "grid place-items-center rounded-xl border-2 font-mono font-bold transition-colors disabled:cursor-default",
        p.wrong === id
          ? "border-rose-500 bg-[color-mix(in_srgb,var(--mistake)_12%,var(--surface))]"
          : "border-line hover:border-[var(--c)]",
        p.correct === id && "border-dashed border-emerald-500",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

function StateView({ state, structure, ...p }: ViewProps & { state: DsState; structure: DsStructure }) {
  if (state.kind === "hash") {
    return (
      <div
        dir="ltr"
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${Math.min(state.size, 11)}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: state.size }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className="text-muted font-mono text-[11px]">{i}</span>
            <Target id={`slot:${i}`} {...p} className="aspect-square w-full max-w-14 text-[15px]">
              {state.table.slots[i] ?? (state.table.chains[i].length ? state.table.chains[i].join(",") : "")}
            </Target>
          </div>
        ))}
      </div>
    );
  }
  if (state.kind === "seq") {
    const label =
      structure === "stack" ? ["bottom", "top"] : structure === "queue" ? ["front", "back"] : ["head", "tail"];
    return (
      <div dir="ltr" className="flex flex-wrap items-center gap-1.5">
        {structure === "linked-list" && (
          <Target id="start" {...p} className="h-11 border-dashed px-2 text-xs">
            start
          </Target>
        )}
        <span className="text-muted me-1 font-mono text-xs">{label[0]}</span>
        <AnimatePresence initial={false}>
          {state.items.map((v, i) => (
            <motion.div
              key={`${v}-${i}`}
              layout
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1.5"
            >
              <Target id={`item:${i}`} {...p} className="size-11 text-[15px]">
                {v}
              </Target>
              {structure === "linked-list" && i < state.items.length - 1 && <span className="text-muted">→</span>}
            </motion.div>
          ))}
        </AnimatePresence>
        <span className="text-muted ms-1 font-mono text-xs">{label[1]}</span>
        {structure !== "linked-list" && (
          <Target id="end" {...p} className="h-11 border-dashed px-2 text-xs">
            + هنا
          </Target>
        )}
      </div>
    );
  }
  // BST: nodes + empty child spots
  const lay = treeLayout(state.tree);
  if (!state.tree) {
    return (
      <div className="flex justify-center">
        <Target id="root" {...p} className="size-12 border-dashed text-xs">
          root
        </Target>
      </div>
    );
  }
  const W = lay.width * 60;
  const H = lay.depth * 72 + 60;
  const pos = Object.fromEntries(lay.nodes.map((n) => [n.value, { x: n.x * 60 + 30, y: n.y * 72 + 26 }]));
  const childOf = new Map(lay.edges.map(([a, b]) => [`${a}-${b < a ? "l" : "r"}`, b]));
  return (
    <div className="overflow-x-auto" dir="ltr">
      <div className="relative mx-auto" style={{ width: W, height: H }} dir="ltr">
        <svg width={W} height={H} className="absolute inset-0" aria-hidden="true">
          {lay.edges.map(([a, b]) => (
            <line
              key={`${a}-${b}`}
              x1={pos[a].x}
              y1={pos[a].y}
              x2={pos[b].x}
              y2={pos[b].y}
              stroke="var(--off)"
              strokeWidth={2.5}
            />
          ))}
        </svg>
        {lay.nodes.map((n) => (
          <div
            key={n.value}
            className="border-line bg-surface absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 font-mono text-sm font-bold"
            style={{ left: pos[n.value].x, top: pos[n.value].y }}
          >
            {n.value}
          </div>
        ))}
        {lay.nodes.flatMap((n) =>
          (["l", "r"] as const)
            .filter((side) => !childOf.has(`${n.value}-${side}`))
            .map((side) => (
              <Target
                key={`${n.value}-${side}`}
                id={`${side === "l" ? "left" : "right"}:${n.value}`}
                {...p}
                className="absolute size-7 -translate-x-1/2 -translate-y-1/2 border-dashed text-[10px]"
              >
                <span className="sr-only">{`${side === "l" ? "شمال" : "يمين"} ${n.value}`}</span>
              </Target>
            ))
            .map((el, i) => {
              const side = i === 0 && !childOf.has(`${n.value}-l`) ? -1 : 1;
              return (
                <div
                  key={el.key}
                  className="absolute"
                  style={{ left: pos[n.value].x + side * 18, top: pos[n.value].y + 44 }}
                >
                  {el}
                </div>
              );
            }),
        )}
      </div>
    </div>
  );
}
