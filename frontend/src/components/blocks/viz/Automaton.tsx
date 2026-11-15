"use client";
import { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import { EPSILON, alphabet, isDFA, run, type AutomatonSpec } from "@/lib/viz/automaton";
import { PlayerControls, VizFrame, usePlayer } from "./player";

const R = 26;

/** <Automaton spec={...} input="abba" />: draws the DFA/NFA and runs it on the input, symbol by symbol. */
export function Automaton({ spec, input = "", title }: { spec: AutomatonSpec; input?: string; title?: string }) {
  const [text, setText] = useState(input);
  const id = useId();
  const sigma = useMemo(() => alphabet(spec), [spec]);
  const clean = [...text].filter((c) => sigma.includes(c)).join("");
  const result = useMemo(() => run(spec, clean), [spec, clean]); // invalid specs throw → build error
  const player = usePlayer(result.steps.length, { interval: 1000 });
  const step = result.steps[player.index];
  const dfa = isDFA(spec);

  // positions: given, or on a circle
  const W = 520;
  const H = 300;
  const pos: Record<string, { x: number; y: number }> = {};
  spec.states.forEach((s, i) => {
    const p = spec.positions?.[s];
    if (p) pos[s] = { x: 40 + (p[0] / 100) * (W - 80), y: 40 + (p[1] / 100) * (H - 80) };
    else {
      const n = spec.states.length;
      if (n <= 4) pos[s] = { x: 70 + (i * (W - 140)) / Math.max(1, n - 1), y: H / 2 };
      else {
        const a = Math.PI + (i * 2 * Math.PI) / n;
        pos[s] = { x: W / 2 + Math.cos(a) * (W / 2 - 60), y: H / 2 + Math.sin(a) * (H / 2 - 50) };
      }
    }
  });

  // group parallel edges into one label
  const edges = new Map<string, { from: string; to: string; syms: string[] }>();
  for (const [from, row] of Object.entries(spec.transitions))
    for (const [sym, t] of Object.entries(row))
      for (const to of Array.isArray(t) ? t : [t]) {
        const k = `${from}→${to}`;
        const e = edges.get(k) ?? { from, to, syms: [] };
        e.syms.push(sym);
        edges.set(k, e);
      }
  const taken = new Set(step.edges.map(([f, , t]) => `${f}→${t}`));
  const done = player.atEnd;

  const edgePath = (from: string, to: string) => {
    const a = pos[from];
    const b = pos[to];
    if (from === to) {
      return {
        d: `M${a.x - 12} ${a.y - R + 4} C${a.x - 40} ${a.y - 80} ${a.x + 40} ${a.y - 80} ${a.x + 12} ${a.y - R + 4}`,
        lx: a.x,
        ly: a.y - 66,
      };
    }
    const both = edges.has(`${to}→${from}`);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const bend = both ? 34 : 0;
    const sx = a.x + (dx / len) * R;
    const sy = a.y + (dy / len) * R;
    const ex = b.x - (dx / len) * (R + 6);
    const ey = b.y - (dy / len) * (R + 6);
    const cx = (a.x + b.x) / 2 + nx * bend;
    const cy = (a.y + b.y) / 2 + ny * bend;
    return {
      d: `M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}`,
      lx: (a.x + b.x) / 2 + nx * (bend * 0.6 + (both ? 0 : -12)),
      ly: (a.y + b.y) / 2 + ny * (bend * 0.6 + (both ? 0 : -12)),
    };
  };

  return (
    <VizFrame
      title={title ?? (dfa ? "DFA" : "NFA")}
      description={`${dfa ? "DFA" : "NFA"} فيه الحالات ${spec.states.join(", ")}، البداية ${spec.start} والقبول ${spec.accept.join(", ")}. على الـ input "${clean}" ${result.accepted ? "بيقبل ✓" : "بيرفض ✗"}. شغّله وشوف الحالة الحالية بتنور مع كل حرف.`}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`${id}-in`} className="text-muted mb-1 block text-sm">
            الـ input (حروف: <bdi className="font-mono">{sigma.join(", ")}</bdi>)
          </label>
          <input
            id={`${id}-in`}
            dir="ltr"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              player.reset();
            }}
            spellCheck={false}
            className="border-line bg-bg w-48 rounded-xl border px-3 py-2 font-mono"
          />
        </div>
      </div>

      {/* input tape */}
      <div dir="ltr" className="mt-3 flex flex-wrap gap-1" aria-label="الـ input">
        {[...clean].map((c, i) => (
          <span
            key={i}
            className={cn(
              "grid size-9 place-items-center rounded-lg border-2 font-mono font-bold transition-colors",
              i < step.read - 1 && "border-line text-muted",
              i === step.read - 1 && "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_14%,transparent)]",
              i >= step.read && "border-line",
            )}
          >
            {c}
          </span>
        ))}
        {clean.length === 0 && <span className="text-muted text-sm">(فاضي: ε)</span>}
      </div>

      <div className="mt-3 overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[420px]"
          direction="ltr"
          role="img"
          aria-label="رسمة الـ automaton"
        >
          <defs>
            <marker
              id={`${id}-arrow`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="var(--muted)" />
            </marker>
            <marker
              id={`${id}-arrow-on`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="var(--signal)" />
            </marker>
          </defs>
          {/* start arrow */}
          <path
            d={`M${pos[spec.start].x - R - 34} ${pos[spec.start].y} H${pos[spec.start].x - R - 4}`}
            stroke="var(--muted)"
            strokeWidth={2.5}
            markerEnd={`url(#${id}-arrow)`}
          />
          {[...edges.values()].map((e) => {
            const p = edgePath(e.from, e.to);
            const on = taken.has(`${e.from}→${e.to}`);
            return (
              <g key={`${e.from}-${e.to}`}>
                <motion.path
                  d={p.d}
                  fill="none"
                  strokeWidth={on ? 3.5 : 2}
                  initial={false}
                  animate={{ stroke: on ? "var(--signal)" : "var(--muted)" }}
                  markerEnd={`url(#${id}-${on ? "arrow-on" : "arrow"})`}
                />
                <text
                  x={p.lx}
                  y={p.ly}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={700}
                  className="font-mono"
                  fill={on ? "var(--signal)" : "var(--ink)"}
                >
                  {e.syms.join(",")}
                </text>
              </g>
            );
          })}
          {spec.states.map((s) => {
            const on = step.active.includes(s);
            const acc = spec.accept.includes(s);
            const verdict = done && on;
            return (
              <g key={s}>
                <motion.circle
                  cx={pos[s].x}
                  cy={pos[s].y}
                  r={R}
                  strokeWidth={3}
                  initial={false}
                  animate={{
                    fill: on ? "color-mix(in srgb, var(--signal) 28%, var(--surface))" : "var(--surface)",
                    stroke: verdict ? (acc ? "var(--tip)" : "var(--mistake)") : on ? "var(--signal)" : "var(--indigo)",
                  }}
                  filter={on ? "drop-shadow(0 0 10px var(--signal))" : undefined}
                />
                {acc && (
                  <circle cx={pos[s].x} cy={pos[s].y} r={R - 5} fill="none" stroke="var(--indigo)" strokeWidth={2} />
                )}
                <text
                  x={pos[s].x}
                  y={pos[s].y + 5}
                  textAnchor="middle"
                  fontSize={14}
                  fontWeight={700}
                  className="font-mono"
                  fill="var(--ink)"
                >
                  {s}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <PlayerControls player={player} label="حرف" />
      <p className="bg-surface-2 mt-3 rounded-2xl p-3 text-[15px]" aria-live="polite">
        {player.index === 0 ? (
          <>
            نبدأ من <b className="font-mono">{step.active.join(", ") || spec.start}</b>
            {!dfa && step.active.length > 1 && <> (بعد الـ {EPSILON}-moves)</>}
          </>
        ) : step.active.length === 0 ? (
          <>
            قرينا <b className="font-mono">{step.symbol}</b>: مفيش transition، الـ machine ماتت ✗
          </>
        ) : (
          <>
            قرينا <b className="font-mono">{step.symbol}</b> ← الحالة دلوقتي{" "}
            <b className="font-mono">{step.active.join(", ")}</b>
          </>
        )}
        {done && (
          <b className={cn("ms-2", result.accepted ? "text-[var(--tip-ink)]" : "text-[var(--mistake-ink)]")}>
            {result.accepted ? "مقبولة ✓" : "مرفوضة ✗"}
          </b>
        )}
      </p>
    </VizFrame>
  );
}
