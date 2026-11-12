"use client";
import { useState } from "react";
import { cn } from "@/components/blocks/shared/cn";
import { evalGate, gateTypes, isSingleInput, type GateType } from "@/lib/viz/gates";
import { GateShape, InputPad, Lamp, Wire, gateGeometry, inputPoint } from "./gate-shapes";
import { VizFrame, VizError } from "./player";

const names = ["A", "B", "C", "D"];

/** <LogicGate type="NAND" />: click the inputs, the output lights up, and the matching truth-table row is highlighted. */
export function LogicGate({ type, inputs }: { type: GateType; inputs?: number }) {
  const n = isSingleInput(type) ? 1 : Math.min(Math.max(inputs ?? 2, 2), 4);
  const [vals, setVals] = useState<boolean[]>(() => Array(n).fill(false));
  if (!gateTypes.includes(type)) return <VizError title="LogicGate" message={`نوع البوابة "${type}" مش معروف`} />;

  const out = evalGate(type, vals);
  const H = Math.max(140, n * 50 + 20);
  const gx = 170;
  const gy = H / 2 - 40;
  const g = gateGeometry(type, gx, gy, 90, 80);
  const row = vals.reduce((acc, v) => acc * 2 + Number(v), 0);

  return (
    <VizFrame
      title={`${type} gate`}
      description={`بوابة ${type} بـ ${n} input. دوس على أي input عشان تغيّره. دلوقتي ${vals.map((v, i) => `${names[i]}=${Number(v)}`).join("، ")} والـ output = ${Number(out)}.`}
    >
      <div className="grid items-center gap-4 md:grid-cols-[1.4fr_1fr]">
        <svg viewBox={`0 0 420 ${H}`} className="h-auto w-full" direction="ltr">
          {vals.map((v, i) => {
            const pad = { x: 10, y: (H * (i + 1)) / (n + 1) - 17 };
            const ip = inputPoint(type, gx, gy, 90, 80, i, n);
            return (
              <g key={i}>
                <Wire d={`M${pad.x + 56} ${pad.y + 17} H${110} V${ip.y} H${ip.x}`} on={v} />
                <InputPad
                  x={pad.x}
                  y={pad.y}
                  name={names[i]}
                  on={v}
                  toggle={() => setVals((s) => s.map((x, j) => (j === i ? !x : x)))}
                />
              </g>
            );
          })}
          <GateShape type={type} x={gx} y={gy} w={90} h={80} on={out} />
          <Wire d={`M${g.outX} ${g.outY} H360`} on={out} delay={0.15} />
          <Lamp x={384} y={g.outY} on={out} />
        </svg>
        <table
          dir="ltr"
          className="border-line mx-auto w-full max-w-60 overflow-hidden rounded-xl border text-center font-mono text-sm"
        >
          <thead className="bg-surface-2">
            <tr>
              {vals.map((_, i) => (
                <th key={i} className="px-2 py-1">
                  {names[i]}
                </th>
              ))}
              <th className="px-2 py-1" style={{ color: "var(--c)" }}>
                out
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 1 << n }, (_, r) => {
              const ins = Array.from({ length: n }, (_, i) => Boolean((r >> (n - 1 - i)) & 1));
              return (
                <tr
                  key={r}
                  className={cn(
                    "border-line border-t transition-colors",
                    r === row && "bg-[color-mix(in_srgb,var(--signal)_22%,transparent)] font-bold",
                  )}
                >
                  {ins.map((b, i) => (
                    <td key={i} className="px-2 py-0.5">
                      {Number(b)}
                    </td>
                  ))}
                  <td className="px-2 py-0.5">{Number(evalGate(type, ins))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </VizFrame>
  );
}
