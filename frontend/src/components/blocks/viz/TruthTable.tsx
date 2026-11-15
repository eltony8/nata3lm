"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { cn } from "@/components/blocks/shared/cn";
import { truthTable } from "@/lib/viz/boolean";
import { VizFrame } from "./player";

/** <TruthTable expr="A·B + C'" /> or expr={["A⊕B", "AB"]}: the table is generated from the expression. */
export function TruthTable({ expr, vars, title }: { expr: string | string[]; vars?: string[]; title?: string }) {
  // invalid expressions throw here → the build fails with the message
  const t = useMemo(() => truthTable(expr, vars), [expr, vars]);
  const [selected, setSelected] = useState<number | null>(null);
  const [showM, setShowM] = useState(false);
  const ones = t.rows.filter((r) => r.outputs[0]).map((r) => r.index);

  return (
    <VizFrame
      title={title ?? "Truth table"}
      description={`جدول الحقيقة لـ ${t.exprs.join(" و ")}: ${t.rows.length} صف لكل قيم ${t.vars.join(", ")}. الدالة الأولى بتطلع 1 في الـ minterms: ${ones.join(", ") || "ولا واحد"}.`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p dir="ltr" className="font-mono text-[15px] font-semibold">
          {t.exprs.map((e, i) => (
            <span key={e} className="me-4">
              F{t.exprs.length > 1 ? i + 1 : ""} = {e}
            </span>
          ))}
        </p>
        <label className="text-muted flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showM}
            onChange={(e) => setShowM(e.target.checked)}
            className="accent-[var(--c)]"
          />
          اظهر رقم الـ minterm
        </label>
      </div>
      <div className="border-line overflow-x-auto rounded-2xl border" dir="ltr">
        <table dir="ltr" className="w-full border-collapse text-center font-mono text-[15px]">
          <thead className="bg-surface-2">
            <tr>
              {showM && <th className="text-muted px-3 py-2 font-semibold">m</th>}
              {t.vars.map((v) => (
                <th key={v} className="px-3 py-2">
                  {v}
                </th>
              ))}
              {t.exprs.map((e, i) => (
                <th key={e} className="border-line border-s-2 px-3 py-2" style={{ color: "var(--c)" }}>
                  F{t.exprs.length > 1 ? i + 1 : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <motion.tr
                key={r.index}
                tabIndex={0}
                onClick={() => setSelected(r.index === selected ? null : r.index)}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") &&
                  (e.preventDefault(), setSelected(r.index === selected ? null : r.index))
                }
                aria-selected={selected === r.index}
                className={cn(
                  "border-line focus-visible:bg-surface-2 cursor-pointer border-t transition-colors outline-none",
                  selected === r.index ? "bg-[color-mix(in_srgb,var(--c)_14%,transparent)]" : "hover:bg-surface-2",
                )}
              >
                {showM && <td className="text-muted px-3 py-1.5 text-sm">m{r.index}</td>}
                {r.inputs.map((b, i) => (
                  <td key={i} className={cn("px-3 py-1.5", !b && "text-muted")}>
                    {Number(b)}
                  </td>
                ))}
                {r.outputs.map((b, i) => (
                  <td key={`o${i}`} className="border-line border-s-2 px-3 py-1.5">
                    <span
                      className={cn(
                        "inline-grid size-7 place-items-center rounded-lg font-bold",
                        b ? "bg-signal text-signal-ink" : "text-muted",
                      )}
                    >
                      {Number(b)}
                    </span>
                  </td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected !== null && (
        <p className="text-muted mt-2 text-sm" aria-live="polite">
          الصف {selected}:{" "}
          <bdi dir="ltr">
            {t.vars.map((v, i) => `${v}=${Number(t.rows[selected].inputs[i])}`).join(", ")} →{" "}
            {t.rows[selected].outputs.map((o) => Number(o)).join(", ")}
          </bdi>
        </p>
      )}
    </VizFrame>
  );
}
