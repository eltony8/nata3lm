"use client";
import { useId, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { Button } from "@/components/blocks/shared/Button";
import { cn } from "@/components/blocks/shared/cn";
import { emptyTable, insertSteps, primeBelow, type HashStep, type HashTable, type Probing } from "@/lib/viz/hash";
import { PlayerControls, VizFrame, usePlayer } from "./player";

const probingName: Record<Probing, string> = {
  linear: "Linear probing",
  quadratic: "Quadratic probing",
  double: "Double hashing",
  chaining: "Separate chaining",
};

type Op = { key: number; before: HashTable; steps: HashStep[]; after: HashTable };

/**
 * <HashTableViz size={7} hash="mod" probing="linear" keys={[10, 17, 24]} />
 * Each insert plays step by step: hash → probes (collisions) → place.
 */
export function HashTableViz({
  size = 7,
  probing = "linear",
  keys = [10, 22, 31, 4, 15, 28, 17],
}: {
  size?: number;
  hash?: "mod";
  probing?: Probing;
  keys?: number[];
}) {
  const cfg = useMemo(() => ({ size, probing }), [size, probing]);
  const [ops, setOps] = useState<Op[]>([]);
  const [queue, setQueue] = useState(keys);
  const [custom, setCustom] = useState("");
  const id = useId();
  const reduce = useReducedMotion();

  const current = ops.at(-1);
  const player = usePlayer(current ? current.steps.length : 1, { interval: 900 });
  const step = current?.steps[player.index];
  const done = !current || player.atEnd;
  const table = !current ? emptyTable(size) : done ? current.after : current.before;

  const insert = (key: number) => {
    const base = current ? current.after : emptyTable(size);
    const r = insertSteps(base, key, cfg);
    setOps((o) => [...o, { key, before: base, steps: r.steps, after: r.table }]);
    player.goTo(0, true);
  };
  const next = () => {
    if (!queue.length) return;
    insert(queue[0]);
    setQueue((q) => q.slice(1));
  };
  const reset = () => {
    setOps([]);
    setQueue(keys);
    player.reset();
  };

  const probed = new Set(
    current?.steps.slice(0, player.index + 1).flatMap((s) => (s.kind === "probe" ? [s.index] : [])) ?? [],
  );
  const activeIndex = step && "index" in step ? step.index : undefined;
  const collisions = ops.reduce(
    (n, o) => n + o.steps.filter((s) => s.kind === "probe" && s.occupiedBy !== null).length,
    0,
  );

  return (
    <VizFrame
      title={`Hash table · ${probingName[probing]}`}
      description={`جدول hash حجمه ${size}، والـ hash function هي key mod ${size}${probing === "double" ? ` والـ h2 = ${primeBelow(size)} − (key mod ${primeBelow(size)})` : ""}. كل key بيتحط خطوة بخطوة: نحسب الـ hash، ولو المكان مشغول (collision) نجرّب اللي بعده بالـ ${probingName[probing]}.`}
    >
      <div className="flex flex-wrap items-end gap-2">
        <Button size="sm" onClick={next} disabled={!queue.length || !done}>
          <Plus className="size-4" aria-hidden="true" /> ضيف {queue[0] ?? ""}
        </Button>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const k = Number(custom);
            if (Number.isInteger(k) && k >= 0 && done) {
              insert(k);
              setCustom("");
            }
          }}
        >
          <label htmlFor={`${id}-k`} className="sr-only">
            key
          </label>
          <input
            id={`${id}-k`}
            dir="ltr"
            inputMode="numeric"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))}
            placeholder="key"
            className="border-line bg-bg w-24 rounded-xl border px-3 py-2 font-mono"
          />
          <Button size="sm" variant="secondary" type="submit" disabled={!custom || !done}>
            ضيف
          </Button>
        </form>
        <button type="button" onClick={reset} className="text-muted hover:text-ink ms-auto text-sm">
          ابدأ من الأول
        </button>
      </div>
      {queue.length > 0 && (
        <p className="text-muted mt-2 text-sm">
          الجاي: <bdi className="font-mono">{queue.join(", ")}</bdi>
        </p>
      )}

      {/* the table */}
      <div
        dir="ltr"
        className="mt-4 grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${Math.min(size, 13)}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: size }, (_, i) => {
          const val = table.slots[i];
          const chain = table.chains[i];
          const isActive = activeIndex === i && !done;
          const wasProbed = probed.has(i) && !done;
          const placedNow =
            done && current && current.steps.some((s) => (s.kind === "place" || s.kind === "chain") && s.index === i);
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className="text-muted font-mono text-[11px]">{i}</span>
              <motion.div
                animate={isActive && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                className={cn(
                  "grid aspect-square w-full max-w-14 place-items-center rounded-xl border-2 font-mono text-[15px] font-bold transition-colors",
                  isActive &&
                    step?.kind === "probe" &&
                    step.occupiedBy !== null &&
                    "border-rose-500 bg-[color-mix(in_srgb,var(--mistake)_14%,var(--surface))]",
                  isActive &&
                    (step?.kind === "hash" || (step?.kind === "probe" && step.occupiedBy === null)) &&
                    "border-[var(--c)]",
                  !isActive && wasProbed && "border-dashed border-[var(--off)]",
                  placedNow && "border-signal bg-[color-mix(in_srgb,var(--signal)_22%,var(--surface))]",
                  !isActive && !wasProbed && !placedNow && "border-line bg-surface",
                )}
              >
                <AnimatePresence>
                  {probing !== "chaining" && val !== null && (
                    <motion.span key={val} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                      {val}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              {probing === "chaining" &&
                chain.map((k, j) => (
                  <motion.span
                    key={k}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="border-line bg-surface-2 w-full max-w-14 rounded-lg border text-center font-mono text-xs"
                  >
                    {j === 0 ? "" : "↓ "}
                    {k}
                  </motion.span>
                ))}
            </div>
          );
        })}
      </div>

      {current && (
        <div className="mt-4">
          <PlayerControls player={player} />
          <div className="bg-surface-2 mt-3 rounded-2xl p-3 text-[15px]" aria-live="polite">
            <StepText step={step} keyValue={current.key} size={size} />
          </div>
        </div>
      )}
      <p className="text-muted mt-2 text-sm">
        عدد الـ collisions لحد دلوقتي: <b className="text-ink">{collisions}</b>
      </p>
    </VizFrame>
  );
}

function StepText({ step, keyValue, size }: { step?: HashStep; keyValue: number; size: number }) {
  if (!step) return null;
  const f = (s: string) => (
    <bdi dir="ltr" className="font-mono font-semibold">
      {s}
    </bdi>
  );
  switch (step.kind) {
    case "hash":
      return <>نحسب الـ hash: {f(`h(${keyValue}) = ${step.formula}`)}</>;
    case "probe":
      return step.occupiedBy === null ? (
        <>نجرّب {f(step.formula)}: المكان فاضي ✓</>
      ) : (
        <>
          نجرّب {f(step.formula)}: مشغول بـ {f(String(step.occupiedBy))}، يبقى <b>collision</b>
        </>
      );
    case "place":
      return (
        <>
          حطينا {f(String(keyValue))} في الخانة {f(String(step.index))} ✓
        </>
      );
    case "chain":
      return (
        <>
          حطينا {f(String(keyValue))} في آخر الـ chain بتاعة الخانة {f(String(step.index))} ✓
        </>
      );
    case "duplicate":
      return <>{f(String(keyValue))} موجود أصلاً في الجدول</>;
    case "full":
      return (
        <>
          الجدول اتملى ({size} خانات)، مفيش مكان لـ {f(String(keyValue))}
        </>
      );
  }
}
