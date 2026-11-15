"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Shuffle } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";
import { sortAlgorithms, sortSteps, type SortAlgorithm } from "@/lib/viz/sort";
import { PlayerControls, VizFrame, usePlayer } from "./player";

const names: Record<SortAlgorithm, string> = {
  bubble: "Bubble sort",
  selection: "Selection sort",
  insertion: "Insertion sort",
  quick: "Quick sort",
};

/** <SortViz algorithm="bubble" array={[5,1,4,2,8]} />: bars move with every compare and swap. */
export function SortViz({
  algorithm = "bubble",
  array = [38, 12, 55, 7, 26, 44, 19, 31],
}: {
  algorithm?: SortAlgorithm;
  array?: number[];
}) {
  const [algo, setAlgo] = useState<SortAlgorithm>(algorithm);
  const [input, setInput] = useState(array);
  const steps = useMemo(() => sortSteps(input, algo), [input, algo]);
  const player = usePlayer(steps.length, { interval: 650 });
  const s = steps[player.index];
  const max = Math.max(...input, 1);
  // each bar keeps its identity (value + which copy of it) so it slides to its new place
  const keyed = s.array.map((v, i) => `${v}#${s.array.slice(0, i).filter((x) => x === v).length}`);

  return (
    <VizFrame
      title={names[algo]}
      description={`${names[algo]} على ${input.join(", ")}: ${steps.length - 1} خطوة. البنفسجي = مقارنة، الأحمر = تبديل، السماوي = اتثبّت في مكانه.`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label="الخوارزمية"
          className="border-line bg-surface-2 flex flex-wrap rounded-xl border p-1"
        >
          {sortAlgorithms.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={algo === a}
              onClick={() => {
                setAlgo(a);
                player.reset();
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-semibold",
                algo === a ? "bg-surface shadow-card" : "text-muted",
              )}
              dir="ltr"
            >
              {names[a].replace(" sort", "")}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setInput((x) => [...x].sort(() => Math.random() - 0.5));
            player.reset();
          }}
          className="text-muted hover:text-ink inline-flex items-center gap-1 text-sm"
        >
          <Shuffle className="size-4" aria-hidden="true" /> لخبط
        </button>
      </div>

      <div
        dir="ltr"
        className="mt-4 flex h-48 items-end gap-1.5"
        role="img"
        aria-label={`الترتيب الحالي: ${s.array.join(", ")}`}
      >
        {s.array.map((v, i) => {
          const cmp = s.compare?.includes(i);
          const sw = s.swap?.includes(i);
          const fixed = s.sorted.includes(i);
          return (
            <motion.div
              key={keyed[i]}
              layout
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="flex flex-1 flex-col items-center justify-end gap-1"
              style={{ height: "100%" }}
            >
              <span className="font-mono text-xs font-bold">{v}</span>
              <div
                className={cn(
                  "w-full rounded-t-lg transition-colors duration-200",
                  sw
                    ? "bg-rose-500"
                    : cmp
                      ? "bg-[var(--violet)]"
                      : fixed
                        ? "bg-signal"
                        : "bg-[color-mix(in_srgb,var(--c)_55%,var(--surface-2))]",
                  s.pivot === i && "ring-2 ring-amber-400 ring-offset-2 ring-offset-[var(--surface)]",
                )}
                style={{ height: `${(v / max) * 82}%` }}
              />
            </motion.div>
          );
        })}
      </div>
      <p className="bg-surface-2 mt-3 rounded-2xl p-3 text-[15px]" aria-live="polite">
        {s.note}
      </p>
      <PlayerControls player={player} className="mt-3" />
    </VizFrame>
  );
}
