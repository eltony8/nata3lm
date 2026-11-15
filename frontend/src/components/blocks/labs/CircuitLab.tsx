"use client";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";
import { checkCircuit, emptyBoard, gateInputs, isSourcePin, liveSignals, type Board } from "@/lib/labs/circuit";
import { useSavedWork } from "@/lib/labs/storage";
import { gateTypes, type GateType } from "@/lib/viz/gates";
import { GateShape, InputPad, Lamp, Wire, gateGeometry, inputPoint } from "@/components/blocks/viz/gate-shapes";
import { useTask, useWorkspace } from "./context";
import { WorkspaceSlot } from "./Task";

const W = 620;
const GW = 70;
const GH = 54;

/**
 * <CircuitLab inputs={["A","B"]} outputs={["F"]} allowedGates={["NAND"]} target={{ F: "A·B" }} maxGates={2} />
 * Tap "+ NAND" to add a gate, drag gates to move them, tap an output pin then an input pin to wire them,
 * tap a wire to delete it. The check compares the board's truth table with the target.
 */
export function CircuitLab({
  inputs,
  outputs,
  target,
  allowedGates,
  maxGates,
  solution,
}: {
  inputs: string[];
  outputs: string[];
  target: Record<string, string>;
  allowedGates?: GateType[];
  maxGates?: number;
  solution?: Board;
}) {
  const { taskKey } = useTask();
  const [board, setBoard, reset] = useSavedWork<Board>(`${taskKey}:board`, emptyBoard());
  const [values, setValues] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(inputs.map((i) => [i, false])),
  );
  const [pending, setPending] = useState<string | null>(null);
  const [selectedGate, setSelectedGate] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const palette = allowedGates ?? (gateTypes.filter((g) => g !== "BUF") as GateType[]);
  const H = Math.max(300, Math.max(inputs.length, outputs.length) * 90 + 40);

  useWorkspace({
    check: () => checkCircuit(board, { inputs, outputs, target, allowedGates, maxGates }),
    showSolution: solution ? () => setBoard(solution) : undefined,
    reset: () => {
      reset();
      setPending(null);
      setSelectedGate(null);
    },
  });

  /* ── geometry ── */
  const padPos = (name: string) => ({
    x: 14,
    y: ((inputs.indexOf(name) + 0.5) * H) / inputs.length - 17,
  });
  const lampPos = (name: string) => ({
    x: W - 46,
    y: ((outputs.indexOf(name) + 0.5) * H) / outputs.length,
  });
  const pinXY = (pin: string): { x: number; y: number } => {
    if (pin.startsWith("in:")) {
      const p = padPos(pin.slice(3));
      return { x: p.x + 56, y: p.y + 17 };
    }
    if (pin.startsWith("out:")) {
      const p = lampPos(pin.slice(4));
      return { x: p.x - 22, y: p.y };
    }
    const [gid, port] = pin.split(":");
    const g = board.gates.find((x) => x.id === gid)!;
    if (port === "o") {
      const geo = gateGeometry(g.type, g.x, g.y, GW, GH);
      return { x: geo.outX, y: geo.outY };
    }
    return inputPoint(g.type, g.x, g.y, GW, GH, Number(port.slice(1)), gateInputs(g.type));
  };

  /* ── editing ── */
  const addGate = (type: GateType) => {
    const n = board.gates.length;
    // next free id: g1, g2, …
    const id = `g${1 + Math.max(0, ...board.gates.map((g) => Number(g.id.replace(/\D/g, "")) || 0))}`;
    setBoard((b) => ({
      ...b,
      gates: [...b.gates, { id, type, x: 150 + (n % 3) * 110, y: 30 + Math.floor(n / 3) * 90 + (n % 2) * 20 }],
    }));
    setSelectedGate(id);
  };
  const removeGate = (id: string) => {
    setBoard((b) => ({
      gates: b.gates.filter((g) => g.id !== id),
      wires: b.wires.filter((w) => !w.from.startsWith(`${id}:`) && !w.to.startsWith(`${id}:`)),
    }));
    setSelectedGate(null);
  };
  const tapPin = (pin: string) => {
    if (!pending) return setPending(pin);
    if (pending === pin) return setPending(null);
    const [a, b] = [pending, pin];
    const from = isSourcePin(a) ? a : isSourcePin(b) ? b : null;
    const to = from === a ? b : a;
    setPending(null);
    if (!from || isSourcePin(to)) return; // two outputs or two inputs: ignore
    if (from.split(":")[0] === to.split(":")[0]) return; // gate into itself
    setBoard((bd) => ({ ...bd, wires: [...bd.wires.filter((w) => w.to !== to), { from, to }] }));
  };
  const removeWire = (to: string) => setBoard((b) => ({ ...b, wires: b.wires.filter((w) => w.to !== to) }));

  const startDrag = (e: React.PointerEvent, id: string) => {
    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM()!.inverse();
    const g = board.gates.find((x) => x.id === id)!;
    const p0 = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm);
    const offset = { x: p0.x - g.x, y: p0.y - g.y };
    let moved = false;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      moved = true;
      const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm);
      const x = Math.max(80, Math.min(W - 150, p.x - offset.x));
      const y = Math.max(6, Math.min(H - GH - 6, p.y - offset.y));
      setBoard((b) => ({
        ...b,
        gates: b.gates.map((x2) => (x2.id === id ? { ...x2, x, y } : x2)),
      }));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!moved) setSelectedGate((s) => (s === id ? null : id));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const live = liveSignals(board, values, outputs);
  const sigOf = (pin: string) => live.pins[pin];

  const renderPin = (pin: string) => {
    const { x, y } = pinXY(pin);
    const active = pending === pin;
    const canConnect = pending && pending !== pin && isSourcePin(pending) !== isSourcePin(pin);
    return (
      <g
        key={pin}
        role="button"
        tabIndex={0}
        aria-label={`pin ${pin}`}
        onClick={(e) => {
          e.stopPropagation();
          tapPin(pin);
        }}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tapPin(pin))}
        className="cursor-crosshair outline-none [&:focus-visible>circle:last-child]:stroke-[var(--violet)]"
      >
        {/* big invisible hit area for fingers */}
        <circle cx={x} cy={y} r={14} fill="transparent" />
        <circle
          cx={x}
          cy={y}
          r={active ? 8 : 6}
          fill={
            active
              ? "var(--violet)"
              : canConnect
                ? "color-mix(in srgb, var(--violet) 35%, var(--surface))"
                : "var(--surface)"
          }
          stroke={active || canConnect ? "var(--violet)" : "var(--muted)"}
          strokeWidth={2.5}
        />
      </g>
    );
  };

  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {palette.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => addGate(t)}
              className="border-line bg-surface inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold hover:border-[var(--c)]"
            >
              <Plus className="size-4" aria-hidden="true" /> {t}
            </button>
          ))}
          {selectedGate && (
            <button
              type="button"
              onClick={() => removeGate(selectedGate)}
              className="ms-auto inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-sm text-[var(--mistake-ink)] hover:bg-[color-mix(in_srgb,var(--mistake)_10%,transparent)]"
            >
              <Trash2 className="size-4" aria-hidden="true" /> امسح البوابة
            </button>
          )}
        </div>
        <p className="text-muted text-xs">
          {pending
            ? "دلوقتي دوس على الطرف التاني عشان توصّل السلك (أو نفس الطرف عشان تلغي)."
            : "دوس على طرف خارج (يمين البوابة) وبعدين على طرف داخل. دوس على السلك عشان تمسحه، واسحب البوابة عشان تحرّكها."}
          {maxGates !== undefined && ` · البوابات: ${board.gates.length}/${maxGates}`}
        </p>

        <div className="border-line bg-bg dot-grid overflow-x-auto rounded-2xl border" dir="ltr">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full min-w-[460px] touch-none select-none"
            direction="ltr"
            onClick={() => {
              setPending(null);
              setSelectedGate(null);
            }}
          >
            {board.wires.map((w) => {
              const a = pinXY(w.from);
              const b = pinXY(w.to);
              const mx = (a.x + b.x) / 2;
              const d = `M${a.x} ${a.y} C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
              return (
                <g
                  key={w.to}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeWire(w.to);
                  }}
                  className="cursor-pointer"
                >
                  <path d={d} stroke="transparent" strokeWidth={16} fill="none" />
                  <Wire d={d} on={!!sigOf(w.from)} />
                </g>
              );
            })}
            {board.gates.map((g) => (
              <g key={g.id}>
                <motion.g
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startDrag(e, g.id);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  tabIndex={0}
                  role="button"
                  aria-label={`${g.type} gate`}
                  onKeyDown={(e) => {
                    const step = {
                      ArrowUp: [0, -10],
                      ArrowDown: [0, 10],
                      ArrowLeft: [-10, 0],
                      ArrowRight: [10, 0],
                    }[e.key];
                    if (step) {
                      e.preventDefault();
                      setBoard((b) => ({
                        ...b,
                        gates: b.gates.map((x) => (x.id === g.id ? { ...x, x: x.x + step[0], y: x.y + step[1] } : x)),
                      }));
                    }
                    if (e.key === "Delete" || e.key === "Backspace") removeGate(g.id);
                  }}
                  className={cn(
                    "cursor-grab outline-none active:cursor-grabbing",
                    selectedGate === g.id && "[&_path]:stroke-[var(--violet)]",
                  )}
                >
                  <GateShape type={g.type} x={g.x} y={g.y} w={GW} h={GH} on={!!sigOf(`${g.id}:o`)} />
                </motion.g>
                {Array.from({ length: gateInputs(g.type) }, (_, i) => renderPin(`${g.id}:i${i}`))}
                {renderPin(`${g.id}:o`)}
              </g>
            ))}
            {inputs.map((name) => (
              <g key={name}>
                <InputPad
                  x={padPos(name).x}
                  y={padPos(name).y}
                  name={name}
                  on={values[name]}
                  toggle={() => setValues((v) => ({ ...v, [name]: !v[name] }))}
                />
                {renderPin(`in:${name}`)}
              </g>
            ))}
            {outputs.map((name) => {
              const v = live.outs[name];
              const p = lampPos(name);
              return (
                <g key={name}>
                  {v === undefined ? (
                    <g>
                      <circle cx={p.x} cy={p.y} r={20} fill="var(--surface-2)" />
                      <text
                        x={p.x}
                        y={p.y + 5}
                        textAnchor="middle"
                        fontWeight={700}
                        fontSize={15}
                        fill="var(--muted)"
                        className="font-mono"
                      >
                        ?
                      </text>
                    </g>
                  ) : (
                    <Lamp x={p.x} y={p.y} on={v} />
                  )}
                  <text
                    x={p.x}
                    y={p.y + 38}
                    textAnchor="middle"
                    fontWeight={700}
                    fontSize={13}
                    fill="var(--ink)"
                    className="font-mono"
                  >
                    {name}
                  </text>
                  {renderPin(`out:${name}`)}
                </g>
              );
            })}
          </svg>
        </div>
        <p dir="ltr" className="text-muted text-start font-mono text-sm">
          target: {outputs.map((o) => `${o} = ${target[o]}`).join(",  ")}
        </p>
      </div>
    </WorkspaceSlot>
  );
}
