"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import { bitsLabel, cellsOf, layout, minimize, termOf } from "@/lib/viz/kmap";
import { VizFrame } from "./player";

const GROUP_COLORS = ["#8B5CF6", "#06B6D4", "#F59E0B", "#10B981", "#F43F5E", "#3B82F6", "#EC4899", "#84CC16"];
type Cell = 0 | 1 | "X";

/** <KMap vars={3} minterms={[1,3,5]} dontCares={[7]} />: click cells to change them; groups and the simplified expression update. */
export function KMap({
  vars,
  minterms = [],
  dontCares = [],
  interactive = true,
}: {
  vars: 2 | 3 | 4;
  minterms?: number[];
  dontCares?: number[];
  interactive?: boolean;
}) {
  const lay = useMemo(() => layout(vars), [vars]);
  const [cells, setCells] = useState<Cell[]>(() =>
    Array.from({ length: 1 << vars }, (_, m) => (minterms.includes(m) ? 1 : dontCares.includes(m) ? "X" : 0)),
  );
  const { ones, dcs, implicants, expression } = useMemo(() => {
    const ones = cells.flatMap((c, m) => (c === 1 ? [m] : []));
    const dcs = cells.flatMap((c, m) => (c === "X" ? [m] : []));
    return { ones, dcs, ...minimize(vars, ones, dcs) };
  }, [vars, cells]);
  const [hover, setHover] = useState<number | null>(null);

  const cycle = (m: number) => setCells((c) => c.map((v, i) => (i !== m ? v : v === 0 ? 1 : v === 1 ? "X" : 0)));
  const groupsOf = (m: number) => implicants.flatMap((imp, gi) => (cellsOf(vars, imp).includes(m) ? [gi] : []));
  const rb = lay.rowVars.length;
  const cb = lay.colVars.length;

  return (
    <VizFrame
      title={`K-map: ${vars} variables`}
      description={`K-map لـ ${vars} متغيرات. الـ 1s في الـ minterms ${ones.join(", ") || "ولا واحد"}${dcs.length ? ` و don't care في ${dcs.join(", ")}` : ""}. التبسيط: F = ${expression}.${interactive ? " دوس على أي خانة عشان تغيّرها (0 ثم 1 ثم X)." : ""}`}
    >
      <div dir="ltr" className="flex flex-wrap items-start gap-6">
        <div className="relative max-w-full overflow-x-auto" dir="ltr">
          <table className="border-separate border-spacing-1 font-mono text-[15px]">
            <thead>
              <tr>
                <th className="text-muted p-1 text-xs">
                  {lay.rowVars.join("")}\{lay.colVars.join("")}
                </th>
                {lay.colCodes.map((c) => (
                  <th key={c} className="text-muted px-1 text-sm font-semibold">
                    {bitsLabel(c, cb)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lay.cells.map((row, ri) => (
                <tr key={ri}>
                  <th className="text-muted pe-1 text-sm font-semibold">{bitsLabel(lay.rowCodes[ri], rb)}</th>
                  {row.map((m) => {
                    const gs = groupsOf(m);
                    const v = cells[m];
                    return (
                      <td key={m} className="p-0">
                        <motion.button
                          type="button"
                          disabled={!interactive}
                          onClick={() => cycle(m)}
                          onMouseEnter={() => gs.length && setHover(gs[0])}
                          onMouseLeave={() => setHover(null)}
                          whileTap={interactive ? { scale: 0.9 } : undefined}
                          aria-label={`m${m} = ${v}`}
                          className={cn(
                            "relative grid size-11 place-items-center rounded-xl border-2 text-lg font-bold transition-colors sm:size-14",
                            v === 1
                              ? "bg-[color-mix(in_srgb,var(--signal)_20%,var(--surface))]"
                              : v === "X"
                                ? "bg-surface-2"
                                : "bg-surface",
                            hover !== null && gs.includes(hover) && "scale-105",
                          )}
                          style={{
                            borderColor: gs.length ? GROUP_COLORS[gs[0] % GROUP_COLORS.length] : "var(--line)",
                            boxShadow:
                              gs
                                .slice(1)
                                .map((g, k) => `0 0 0 ${3 + k * 3}px ${GROUP_COLORS[g % GROUP_COLORS.length]}55`)
                                .join(", ") || undefined,
                          }}
                        >
                          <span className={v === 0 ? "text-muted" : ""}>{v}</span>
                          <span className="text-muted absolute right-1 bottom-0.5 text-[9px] font-normal">{m}</span>
                        </motion.button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="min-w-48 flex-1">
          <div className="text-muted text-sm">التبسيط</div>
          <p className="mt-1 font-mono text-xl font-bold">F = {expression}</p>
          <ul className="mt-3 grid gap-1.5 text-sm">
            {implicants.map((imp, gi) => (
              <li
                key={gi}
                onMouseEnter={() => setHover(gi)}
                onMouseLeave={() => setHover(null)}
                className={cn("flex items-center gap-2 rounded-lg px-2 py-1", hover === gi && "bg-surface-2")}
              >
                <span className="size-3 rounded-full" style={{ background: GROUP_COLORS[gi % GROUP_COLORS.length] }} />
                <span className="font-mono font-semibold">{termOf(vars, imp)}</span>
                <span className="text-muted font-mono text-xs">m({cellsOf(vars, imp).join(",")})</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </VizFrame>
  );
}
