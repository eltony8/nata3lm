"use client";
import { useMemo } from "react";
import { cn } from "@/components/blocks/shared/cn";
import { checkPrediction, checkTrace, type TraceRow } from "@/lib/labs/trace";
import { useSavedWork } from "@/lib/labs/storage";
import { useTask, useWorkspace } from "./context";
import { WorkspaceSlot } from "./Task";

function CodeView({ code, highlight }: { code: string; highlight?: number }) {
  return (
    <pre
      dir="ltr"
      className="border-line bg-surface-2 overflow-x-auto rounded-2xl border py-2 font-mono text-[14px] leading-relaxed"
    >
      {code
        .replace(/\n$/, "")
        .split("\n")
        .map((l, i) => (
          <div
            key={i}
            className={cn("flex px-3", highlight === i + 1 && "bg-[color-mix(in_srgb,var(--c)_16%,transparent)]")}
          >
            <span className="text-muted w-7 flex-none text-end select-none">{i + 1}</span>
            <span className="ps-3 whitespace-pre">{l || " "}</span>
          </div>
        ))}
    </pre>
  );
}

/** <OutputPredict lang="java" code={`…`} output={"3\n5"} loose={false} />: predict the output before seeing it. */
export function OutputPredict({
  code,
  output,
  lang = "",
  loose = false,
}: {
  code: string;
  output: string;
  lang?: string;
  loose?: boolean;
}) {
  const { taskKey } = useTask();
  const [guess, setGuess, reset] = useSavedWork(`${taskKey}:predict`, "");
  useWorkspace({
    check: () => checkPrediction(guess, output, loose),
    showSolution: () => setGuess(output),
    reset,
  });
  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        {lang && <span className="text-muted font-mono text-sm uppercase">{lang}</span>}
        <CodeView code={code} />
        <label className="text-sm font-semibold">
          الـ output هيطلع إيه؟
          <textarea
            dir="ltr"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            rows={Math.max(3, output.split("\n").length + 1)}
            spellCheck={false}
            className="border-line bg-bg focus:border-indigo mt-1 block w-full rounded-xl border-[1.5px] p-3 font-mono text-[15px] font-normal outline-none"
            placeholder="اكتب الـ output سطر سطر"
          />
        </label>
      </div>
    </WorkspaceSlot>
  );
}

/**
 * <TraceLab lang="java" code={`…`} vars={["i", "sum"]} trace={[{ line: 2, values: { i: 0, sum: 0 } }, …]} />
 * The student fills the variable values after each executed line; checked against the real trace.
 */
export function TraceLab({
  code,
  vars,
  trace,
  lang = "",
}: {
  code: string;
  vars: string[];
  trace: TraceRow[];
  lang?: string;
}) {
  const { taskKey } = useTask();
  const empty = useMemo(() => trace.map(() => Object.fromEntries(vars.map((v) => [v, ""]))), [trace, vars]);
  const [answers, setAnswers, reset] = useSavedWork<Record<string, string>[]>(`${taskKey}:trace`, empty);
  const focusRow = answers.findIndex((row, i) => vars.some((v) => v in trace[i].values && !row?.[v]));
  useWorkspace({
    check: () => checkTrace(answers, trace, vars),
    showSolution: () =>
      setAnswers(trace.map((r) => Object.fromEntries(vars.map((v) => [v, v in r.values ? String(r.values[v]) : ""])))),
    reset,
  });
  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        {lang && <span className="text-muted font-mono text-sm uppercase">{lang}</span>}
        <CodeView code={code} highlight={trace[focusRow < 0 ? trace.length - 1 : focusRow]?.line} />
        <div className="border-line overflow-x-auto rounded-2xl border" dir="ltr">
          <table dir="ltr" className="w-full font-mono text-sm">
            <thead className="bg-surface-2">
              <tr>
                <th className="px-2 py-1.5 text-start">#</th>
                <th className="px-2 py-1.5 text-start">line</th>
                {vars.map((v) => (
                  <th key={v} className="px-2 py-1.5 text-start">
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trace.map((row, i) => (
                <tr
                  key={i}
                  className={cn(
                    "border-line border-t",
                    i === focusRow && "bg-[color-mix(in_srgb,var(--c)_7%,transparent)]",
                  )}
                >
                  <td className="text-muted px-2 py-1">{i + 1}</td>
                  <td className="px-2 py-1">{row.line}</td>
                  {vars.map((v) => (
                    <td key={v} className="px-1 py-1">
                      {v in row.values ? (
                        <input
                          value={answers[i]?.[v] ?? ""}
                          onChange={(e) =>
                            setAnswers((a) => a.map((r, j) => (j === i ? { ...r, [v]: e.target.value } : r)))
                          }
                          aria-label={`خطوة ${i + 1}، سطر ${row.line}: ${v}`}
                          className="border-line bg-bg focus:border-indigo w-16 rounded-lg border px-2 py-1 outline-none"
                        />
                      ) : (
                        <span className="text-muted px-2">–</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted text-xs">اكتب قيمة كل متغير بعد ما السطر يتنفّذ.</p>
      </div>
    </WorkspaceSlot>
  );
}
