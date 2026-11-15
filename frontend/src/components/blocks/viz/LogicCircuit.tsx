"use client";
import { useMemo, useState } from "react";
import { levels, simulate, isSingleInput, type CircuitSpec } from "@/lib/viz/gates";
import { GateShape, InputPad, Lamp, Wire, gateGeometry, inputPoint } from "./gate-shapes";
import { VizFrame } from "./player";

const GW = 70;
const GH = 54;
const COL = 150;
const ROW = 84;

/**
 * <LogicCircuit spec={{ inputs: ["A","B"], gates: [{id:"n1",type:"NAND",in:["A","B"]}], outputs: {F:"n1"} }} />
 * Gates are placed in columns by depth. Toggle the inputs: signals light up column by column.
 */
export function LogicCircuit({ spec, title }: { spec: CircuitSpec; title?: string }) {
  const depth = useMemo(() => levels(spec), [spec]); // throws on bad specs → build error
  const [vals, setVals] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(spec.inputs.map((i) => [i, false])),
  );
  const sig = simulate(spec, vals);

  const maxDepth = Math.max(1, ...spec.gates.map((g) => depth[g.id]));
  const cols: string[][] = Array.from({ length: maxDepth + 1 }, () => []);
  spec.inputs.forEach((i) => cols[0].push(i));
  spec.gates.forEach((g) => cols[depth[g.id]].push(g.id));
  const rows = Math.max(...cols.map((c) => c.length), Object.keys(spec.outputs).length);
  const H = rows * ROW + 20;
  const W = (maxDepth + 1) * COL + 120;

  const pos: Record<string, { x: number; y: number }> = {};
  cols.forEach((ids, c) =>
    ids.forEach((id, r) => {
      const y = ((r + 0.5) * H) / ids.length;
      pos[id] = c === 0 ? { x: 10, y } : { x: 40 + c * COL, y };
    }),
  );
  const outPoint = (id: string) => {
    if (spec.inputs.includes(id)) return { x: pos[id].x + 56, y: pos[id].y };
    const g = spec.gates.find((x) => x.id === id)!;
    const geo = gateGeometry(g.type, pos[id].x, pos[id].y - GH / 2, GW, GH);
    return { x: geo.outX, y: geo.outY };
  };
  const outs = Object.entries(spec.outputs);

  return (
    <VizFrame
      title={title ?? "Logic circuit"}
      description={`دايرة فيها ${spec.gates.length} بوابة و inputs ${spec.inputs.join(", ")}. دوس على الـ inputs وشوف الإشارة بتمشي لحد ${outs.map(([o]) => o).join(", ")}. دلوقتي: ${outs.map(([o, s]) => `${o} = ${Number(sig[s])}`).join("، ")}.`}
    >
      <div className="overflow-x-auto" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[420px]" direction="ltr">
          {spec.gates.map((g) =>
            g.in.map((src, i) => {
              const from = outPoint(src);
              const to = inputPoint(
                g.type,
                pos[g.id].x,
                pos[g.id].y - GH / 2,
                GW,
                GH,
                i,
                isSingleInput(g.type) ? 1 : g.in.length,
              );
              const mx = (from.x + to.x) / 2;
              return (
                <Wire
                  key={`${g.id}-${i}`}
                  d={`M${from.x} ${from.y} C${mx} ${from.y} ${mx} ${to.y} ${to.x} ${to.y}`}
                  on={sig[src]}
                  delay={depth[g.id] * 0.12}
                />
              );
            }),
          )}
          {outs.map(([name, src], i) => {
            const from = outPoint(src);
            const y = ((i + 0.5) * H) / outs.length;
            return (
              <Wire
                key={name}
                d={`M${from.x} ${from.y} C${W - 70} ${from.y} ${W - 90} ${y} ${W - 62} ${y}`}
                on={sig[src]}
                delay={(maxDepth + 1) * 0.12}
              />
            );
          })}
          {spec.gates.map((g) => (
            <GateShape key={g.id} type={g.type} x={pos[g.id].x} y={pos[g.id].y - GH / 2} w={GW} h={GH} on={sig[g.id]} />
          ))}
          {spec.inputs.map((i) => (
            <InputPad
              key={i}
              x={pos[i].x}
              y={pos[i].y - 17}
              name={i}
              on={vals[i]}
              toggle={() => setVals((v) => ({ ...v, [i]: !v[i] }))}
            />
          ))}
          {outs.map(([name, src], i) => (
            <Lamp key={name} x={W - 40} y={((i + 0.5) * H) / outs.length} name={undefined} on={sig[src]} />
          ))}
        </svg>
      </div>
      <p dir="ltr" className="mt-2 text-start font-mono text-sm">
        {outs.map(([o, s]) => (
          <span key={o} className="me-4">
            {o} = <b className={sig[s] ? "text-[var(--signal)]" : "text-muted"}>{Number(sig[s])}</b>
          </span>
        ))}
      </p>
    </VizFrame>
  );
}
