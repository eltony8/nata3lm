"use client";
import { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import { GrammarError, buildOrder, derivation, parse, type Grammar, type ParseNode } from "@/lib/viz/parse";
import { PlayerControls, VizFrame, usePlayer } from "./player";

type Placed = { node: ParseNode; x: number; y: number; parent?: number };

function place(root: ParseNode): { items: Placed[]; width: number; depth: number } {
  const items: Placed[] = [];
  let leaf = 0;
  let depth = 0;
  const go = (n: ParseNode, d: number, parent?: number): number => {
    depth = Math.max(depth, d);
    let x: number;
    if (!n.children.length) x = leaf++;
    else {
      const xs = n.children.map((c) => go(c, d + 1, n.id));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    items.push({ node: n, x, y: d, parent });
    return x;
  };
  go(root, 0);
  return { items, width: leaf, depth: depth + 1 };
}

/**
 * <ParseTree grammar={{ start: "E", rules: { E: ["T + E", "T"], T: ["id", "( E )"] } }} input="id + id" />
 * The tree grows top-down (leftmost derivation), one node per step.
 */
export function ParseTree({ grammar, input: initial }: { grammar: Grammar; input: string }) {
  const [input, setInput] = useState(initial);
  const id = useId();
  const parsed = useMemo(() => {
    try {
      return { root: parse(grammar, input), error: "" };
    } catch (e) {
      if (e instanceof GrammarError) return { root: null, error: e.message };
      throw e;
    }
  }, [grammar, input]);
  const order = useMemo(() => (parsed.root ? buildOrder(parsed.root) : []), [parsed.root]);
  const forms = useMemo(() => (parsed.root ? derivation(parsed.root) : []), [parsed.root]);
  const player = usePlayer(Math.max(1, order.length), { interval: 700 });
  const shown = new Set(order.slice(0, player.index + 1));

  const lay = parsed.root ? place(parsed.root) : null;
  const W = Math.max(3, lay?.width ?? 3) * 64;
  const H = (lay?.depth ?? 1) * 64 + 10;
  const pos = (it: Placed) => ({ x: it.x * 64 + 32, y: it.y * 64 + 28 });
  const byId = new Map(lay?.items.map((i) => [i.node.id, i]));
  // how far along the derivation are we: count non-terminals already expanded
  const expanded = lay
    ? lay.items.filter((i) => !i.node.terminal && i.node.children.every((c) => shown.has(c.id))).length
    : 0;

  return (
    <VizFrame
      title="Parse tree"
      description={`الـ parse tree لـ "${input}" من الـ grammar اللي بادئة بـ ${grammar.start}. الشجرة بتتبني من فوق لتحت ومن الشمال لليمين (leftmost derivation)، والأوراق في الآخر هي الـ input.`}
    >
      <div dir="ltr" className="bg-surface-2 rounded-2xl p-3 font-mono text-sm">
        {Object.entries(grammar.rules).map(([lhs, prods]) => (
          <div key={lhs}>
            <b>{lhs}</b> → {prods.map((p) => p || "ε").join(" | ")}
          </div>
        ))}
      </div>
      <label htmlFor={`${id}-in`} className="text-muted mt-3 mb-1 block text-sm">
        الـ input (افصل بين الـ tokens بمسافة)
      </label>
      <input
        id={`${id}-in`}
        dir="ltr"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          player.reset();
        }}
        spellCheck={false}
        className={cn(
          "bg-bg w-full max-w-sm rounded-xl border px-3 py-2 font-mono",
          parsed.error ? "border-rose-500" : "border-line",
        )}
      />
      {parsed.error && (
        <p role="alert" className="mt-2 text-sm text-[var(--mistake-ink)]">
          {parsed.error}
        </p>
      )}

      {lay && (
        <>
          <div className="mt-3 overflow-x-auto" dir="ltr">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="mx-auto h-auto w-full"
              style={{ maxWidth: W * 1.3, minWidth: Math.min(W, 340) }}
              direction="ltr"
            >
              {lay.items.map((it) => {
                if (it.parent === undefined || !shown.has(it.node.id)) return null;
                const p = pos(byId.get(it.parent)!);
                const c = pos(it);
                return (
                  <motion.line
                    key={`e${it.node.id}`}
                    x1={p.x}
                    y1={p.y + 14}
                    x2={c.x}
                    y2={c.y - 14}
                    stroke="var(--off)"
                    strokeWidth={2.5}
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                  />
                );
              })}
              {lay.items.map((it) => {
                if (!shown.has(it.node.id)) return null;
                const c = pos(it);
                const latest = order[player.index] === it.node.id;
                return (
                  <motion.g
                    key={it.node.id}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    style={{ transformOrigin: `${c.x}px ${c.y}px` }}
                  >
                    {it.node.terminal ? (
                      <rect
                        x={c.x - 24}
                        y={c.y - 15}
                        width={48}
                        height={30}
                        rx={8}
                        fill="color-mix(in srgb, var(--signal) 22%, var(--surface))"
                        stroke={latest ? "var(--c)" : "var(--signal)"}
                        strokeWidth={latest ? 3 : 2}
                      />
                    ) : (
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={18}
                        fill="var(--surface)"
                        stroke={latest ? "var(--c)" : "var(--indigo)"}
                        strokeWidth={latest ? 3.5 : 2.5}
                      />
                    )}
                    <text
                      x={c.x}
                      y={c.y + 5}
                      textAnchor="middle"
                      fontWeight={700}
                      fontSize={13}
                      fill="var(--ink)"
                      className="font-mono"
                    >
                      {it.node.symbol}
                    </text>
                  </motion.g>
                );
              })}
            </svg>
          </div>
          <PlayerControls player={player} label="node" className="mt-2" />
          <div dir="ltr" className="bg-surface-2 mt-3 rounded-2xl p-3 font-mono text-sm" aria-live="polite">
            {forms.slice(0, expanded + 1).map((f, i) => (
              <div key={i} className={i === expanded ? "font-bold" : "text-muted"}>
                {i === 0 ? "" : "⇒ "}
                {f}
              </div>
            ))}
          </div>
        </>
      )}
    </VizFrame>
  );
}
