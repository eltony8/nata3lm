"use client";
import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/blocks/shared/Button";
import { cn } from "@/components/blocks/shared/cn";
import {
  arrayDeleteSteps,
  arrayInsertSteps,
  arraySearchSteps,
  bstDeleteSteps,
  bstFrom,
  bstInsertSteps,
  bstSearchSteps,
  listDeleteSteps,
  listInsertSteps,
  listSearchSteps,
  treeLayout,
  type ArrayStep,
  type BST,
  type ListStep,
  type TreeStep,
} from "@/lib/viz/ds";
import { PlayerControls, VizFrame, usePlayer } from "./player";

/* ───────────── shared: operation form ───────────── */

type Field = { name: string; label: string; initial: string };
type OpDef = { key: string; label: string; fields: Field[] };

function OpForm({
  ops,
  onRun,
  disabled,
}: {
  ops: OpDef[];
  onRun: (op: string, values: Record<string, number>) => void;
  disabled?: boolean;
}) {
  const [op, setOp] = useState(ops[0].key);
  const def = ops.find((o) => o.key === op)!;
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(ops.flatMap((o) => o.fields.map((f) => [`${o.key}.${f.name}`, f.initial]))),
  );
  const id = useId();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(def.fields.map((f) => [f.name, Number(vals[`${op}.${f.name}`])]));
        if (Object.values(values).every(Number.isFinite)) onRun(op, values);
      }}
    >
      <div role="radiogroup" aria-label="العملية" className="border-line bg-surface-2 flex rounded-xl border p-1">
        {ops.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={op === o.key}
            onClick={() => setOp(o.key)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-semibold",
              op === o.key ? "bg-surface shadow-card text-ink" : "text-muted",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {def.fields.map((f) => (
        <label key={f.name} className="text-muted text-xs">
          {f.label}
          <input
            id={`${id}-${f.name}`}
            dir="ltr"
            inputMode="numeric"
            value={vals[`${op}.${f.name}`]}
            onChange={(e) => setVals((v) => ({ ...v, [`${op}.${f.name}`]: e.target.value.replace(/[^\d-]/g, "") }))}
            className="border-line bg-bg text-ink mt-0.5 block w-20 rounded-xl border px-3 py-2 font-mono text-sm"
          />
        </label>
      ))}
      <Button size="sm" type="submit" disabled={disabled}>
        نفّذ
      </Button>
    </form>
  );
}

function Note({ text }: { text?: string }) {
  return (
    <p className="bg-surface-2 mt-3 min-h-11 rounded-2xl p-3 text-[15px]" aria-live="polite">
      {text}
    </p>
  );
}

/* ───────────── Array ───────────── */

export function ArrayViz({ initial = [12, 5, 8, 21, 3] }: { initial?: number[] }) {
  const [arr, setArr] = useState(initial);
  const [steps, setSteps] = useState<ArrayStep[]>([{ array: initial, highlight: [], note: "اختار عملية ونفّذها" }]);
  const player = usePlayer(steps.length, { interval: 800 });
  const s = steps[player.index];
  const run = (op: string, v: Record<string, number>) => {
    const st =
      op === "insert"
        ? arrayInsertSteps(arr, v.index, v.value)
        : op === "delete"
          ? arrayDeleteSteps(arr, v.index)
          : arraySearchSteps(arr, v.value);
    setSteps(st);
    const final = st.at(-1)!.array.filter((x): x is number => x !== null);
    if (op !== "search") setArr(final);
    player.goTo(0, true);
  };
  return (
    <VizFrame
      title="Array"
      description={`Array فيها ${arr.length} عناصر: ${arr.join(", ")}. الـ insert والـ delete بيزحزحوا العناصر، والـ search بيعدّي عليهم واحد واحد.`}
    >
      <OpForm
        onRun={run}
        ops={[
          {
            key: "insert",
            label: "Insert",
            fields: [
              { name: "value", label: "القيمة", initial: "7" },
              { name: "index", label: "index", initial: "1" },
            ],
          },
          {
            key: "delete",
            label: "Delete",
            fields: [{ name: "index", label: "index", initial: "0" }],
          },
          {
            key: "search",
            label: "Search",
            fields: [{ name: "value", label: "القيمة", initial: "21" }],
          },
        ]}
      />
      <div dir="ltr" className="mt-4 flex flex-wrap gap-1.5">
        {s.array.map((v, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <motion.div
              layout
              className={cn(
                "grid size-12 place-items-center rounded-xl border-2 font-mono font-bold",
                s.found === i
                  ? "border-signal bg-[color-mix(in_srgb,var(--signal)_22%,var(--surface))]"
                  : s.highlight.includes(i)
                    ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_12%,var(--surface))]"
                    : v === null
                      ? "border-line border-dashed"
                      : "border-line bg-surface",
              )}
            >
              {v ?? ""}
            </motion.div>
            <span className="text-muted font-mono text-[11px]">{i}</span>
          </div>
        ))}
      </div>
      <Note text={s.note} />
      <PlayerControls player={player} className="mt-3" />
    </VizFrame>
  );
}

/* ───────────── Linked list ───────────── */

export function LinkedListViz({ initial = [3, 8, 15] }: { initial?: number[] }) {
  const [list, setList] = useState(initial);
  const [steps, setSteps] = useState<ListStep[]>([{ list: initial, note: "اختار عملية ونفّذها" }]);
  const player = usePlayer(steps.length, { interval: 800 });
  const s = steps[player.index];
  const run = (op: string, v: Record<string, number>) => {
    const st =
      op === "head"
        ? listInsertSteps(list, v.value, "head")
        : op === "tail"
          ? listInsertSteps(list, v.value, "tail")
          : op === "delete"
            ? listDeleteSteps(list, v.value)
            : listSearchSteps(list, v.value);
    setSteps(st);
    setList(st.at(-1)!.list);
    player.goTo(0, true);
  };
  return (
    <VizFrame
      title="Linked list"
      description={`Linked list فيها ${list.join(" → ")}. كل node بتشاور على اللي بعدها، والوصول لأي node محتاج نمشي من الـ head.`}
    >
      <OpForm
        onRun={run}
        ops={[
          {
            key: "head",
            label: "Insert head",
            fields: [{ name: "value", label: "القيمة", initial: "1" }],
          },
          {
            key: "tail",
            label: "Insert tail",
            fields: [{ name: "value", label: "القيمة", initial: "20" }],
          },
          {
            key: "delete",
            label: "Delete",
            fields: [{ name: "value", label: "القيمة", initial: "8" }],
          },
          {
            key: "search",
            label: "Search",
            fields: [{ name: "value", label: "القيمة", initial: "15" }],
          },
        ]}
      />
      <div dir="ltr" className="mt-4 flex flex-wrap items-center gap-y-3">
        <span className="text-muted me-2 font-mono text-xs">head</span>
        <AnimatePresence initial={false}>
          {s.list.map((v, i) => (
            <motion.div
              key={`${v}-${i}`}
              layout
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: s.removed === i ? 0.35 : 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              className="flex items-center"
            >
              <div
                className={cn(
                  "flex overflow-hidden rounded-xl border-2 font-mono font-bold",
                  s.current === i
                    ? "border-[var(--c)]"
                    : s.inserted === i
                      ? "border-signal"
                      : s.removed === i
                        ? "border-rose-500"
                        : "border-line",
                )}
              >
                <span
                  className={cn(
                    "grid h-11 w-11 place-items-center",
                    s.inserted === i && "bg-[color-mix(in_srgb,var(--signal)_22%,transparent)]",
                  )}
                >
                  {v}
                </span>
                <span className="border-line bg-surface-2 grid h-11 w-6 place-items-center border-s text-xs">•</span>
              </div>
              <span className="text-muted px-1.5">→</span>
            </motion.div>
          ))}
        </AnimatePresence>
        <span className="text-muted font-mono text-xs">null</span>
      </div>
      <Note text={s.note} />
      <PlayerControls player={player} className="mt-3" />
    </VizFrame>
  );
}

/* ───────────── Binary search tree ───────────── */

export function TreeViz({ initial = [50, 30, 70, 20, 40, 60, 80] }: { initial?: number[] }) {
  const [tree, setTree] = useState<BST>(() => bstFrom(initial));
  const [steps, setSteps] = useState<TreeStep[]>([{ tree, path: [], note: "اختار عملية ونفّذها" }]);
  const player = usePlayer(steps.length, { interval: 900 });
  const s = steps[player.index];
  const run = (op: string, v: Record<string, number>) => {
    const st =
      op === "insert"
        ? bstInsertSteps(tree, v.value)
        : op === "delete"
          ? bstDeleteSteps(tree, v.value)
          : bstSearchSteps(tree, v.value);
    setSteps(st);
    setTree(st.at(-1)!.tree);
    player.goTo(0, true);
  };
  const lay = treeLayout(s.tree);
  const W = Math.max(lay.width, 3) * 56;
  const H = lay.depth * 70 + 20;
  const pos = Object.fromEntries(lay.nodes.map((n) => [n.value, { x: n.x * 56 + 28, y: n.y * 70 + 34 }]));

  return (
    <VizFrame
      title="Binary search tree"
      description="BST: كل اللي في الشمال أصغر من الـ node، وكل اللي في اليمين أكبر. نفّذ insert أو search أو delete وشوف المسار من الـ root."
    >
      <OpForm
        onRun={run}
        ops={[
          {
            key: "insert",
            label: "Insert",
            fields: [{ name: "value", label: "القيمة", initial: "65" }],
          },
          {
            key: "search",
            label: "Search",
            fields: [{ name: "value", label: "القيمة", initial: "60" }],
          },
          {
            key: "delete",
            label: "Delete",
            fields: [{ name: "value", label: "القيمة", initial: "30" }],
          },
        ]}
      />
      <div className="mt-3 overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mx-auto h-auto w-full"
          style={{ maxWidth: W * 1.2, minWidth: Math.min(W, 360) }}
          direction="ltr"
        >
          {lay.edges.map(([a, b]) => (
            <motion.line
              key={`${a}-${b}`}
              initial={false}
              animate={{
                x1: pos[a].x,
                y1: pos[a].y,
                x2: pos[b].x,
                y2: pos[b].y,
                stroke: s.path.includes(a) && s.path.includes(b) ? "var(--signal)" : "var(--off)",
              }}
              strokeWidth={3}
            />
          ))}
          {lay.nodes.map((n) => {
            const p = pos[n.value];
            const state =
              s.found === n.value
                ? "found"
                : s.added === n.value
                  ? "added"
                  : s.current === n.value
                    ? "current"
                    : s.path.includes(n.value)
                      ? "path"
                      : "idle";
            return (
              <motion.g
                key={n.value}
                initial={false}
                animate={{ x: p.x, y: p.y }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
              >
                <circle
                  r={20}
                  fill={
                    state === "found" || state === "added"
                      ? "color-mix(in srgb, var(--signal) 30%, var(--surface))"
                      : "var(--surface)"
                  }
                  stroke={
                    state === "idle"
                      ? "var(--line)"
                      : state === "path"
                        ? "var(--off)"
                        : state === "current"
                          ? "var(--c)"
                          : "var(--signal)"
                  }
                  strokeWidth={3}
                />
                <text y={5} textAnchor="middle" fontWeight={700} fontSize={14} fill="var(--ink)" className="font-mono">
                  {n.value}
                </text>
              </motion.g>
            );
          })}
        </svg>
        {!s.tree && <p className="text-muted text-center text-sm">الشجرة فاضية</p>}
      </div>
      <Note text={s.note} />
      <PlayerControls player={player} className="mt-3" />
    </VizFrame>
  );
}
