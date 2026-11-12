"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { compareResults, type ResultSet } from "@/lib/labs/sql";
import { useSavedWork } from "@/lib/labs/storage";
import { createSqlRunner, type RunResult } from "@/lib/runners";
import type { WorkerRunner } from "@/lib/runners/worker-runner";
import { CodeEditor } from "./CodeEditor";
import { useTask, useWorkspace } from "./context";
import { WorkspaceSlot } from "./Task";

/**
 * <SqlLab schema="CREATE TABLE …" seed="INSERT …" solution="SELECT …" ordered={false} />
 * The expected result is computed by running `solution` on the same data.
 */
export function SqlLab({
  schema,
  seed = "",
  solution,
  starter = "SELECT ",
  ordered = false,
}: {
  schema: string;
  seed?: string;
  solution: string;
  starter?: string;
  ordered?: boolean;
}) {
  const { taskKey } = useTask();
  const [query, setQuery, reset] = useSavedWork(`${taskKey}:sql`, starter);
  const [out, setOut] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(false);
  const runner = useRef<WorkerRunner | null>(null);
  const getSql = () => (runner.current ??= createSqlRunner(schema, seed));

  useEffect(() => {
    getSql()
      .warmUp()
      .catch(() => {});
    // the runner is created once per task
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exec = async (q: string) => {
    setLoading(true);
    try {
      return await getSql().run(q);
    } catch (e) {
      return { stdout: "", error: (e as Error).message, ms: 0 } as RunResult;
    } finally {
      setLoading(false);
    }
  };

  useWorkspace({
    run: async () => setOut(await exec(query)),
    runLabel: "نفّذ",
    check: async () => {
      const got = await exec(query);
      setOut(got);
      if (got.error) return { passed: false, message: `الـ query فيها error: ${got.error}` };
      if (got.timedOut) return { passed: false, message: "الـ query أخدت وقت كتير ووقفناها." };
      const want = await exec(solution);
      return compareResults(got.table as ResultSet, want.table as ResultSet, { ordered });
    },
    showSolution: () => setQuery(solution),
    reset: () => {
      reset();
      setOut(null);
    },
  });

  const tables = [...schema.matchAll(/CREATE\s+TABLE\s+(\w+)\s*\(([^;]*?)\)\s*;/gi)].map((m) => ({
    name: m[1],
    cols: m[2]
      .split(",")
      .map((c) => c.trim().split(/\s+/)[0])
      .filter((c) => c && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK)$/i.test(c)),
  }));

  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        <div dir="ltr" className="flex flex-wrap gap-2">
          {tables.map((t) => (
            <div key={t.name} className="border-line bg-surface-2 rounded-xl border px-3 py-2 font-mono text-xs">
              <b>{t.name}</b>({t.cols.join(", ")})
            </div>
          ))}
        </div>
        <CodeEditor value={query} onChange={setQuery} lang="sql" label="الـ query بتاعتك" minHeight="120px" />
        <div className="border-line min-h-20 overflow-auto rounded-2xl border" aria-live="polite">
          {loading && (
            <p className="text-muted flex items-center gap-2 p-3 text-sm">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> بنجهّز الـ SQL…
            </p>
          )}
          {!loading && !out && <p className="text-muted p-3 text-sm">النتيجة هتظهر هنا</p>}
          {!loading && out?.timedOut && (
            <p className="p-3 text-sm text-[var(--exam-ink)]">الـ query أخدت أكتر من 5 ثواني ووقفناها.</p>
          )}
          {!loading && out?.error && (
            <pre dir="ltr" className="p-3 font-mono text-sm whitespace-pre-wrap text-[var(--mistake-ink)]">
              {out.error}
            </pre>
          )}
          {!loading && out?.table && (
            <table dir="ltr" className="w-full font-mono text-[13px]">
              <thead className="bg-surface-2">
                <tr>
                  {out.table.columns.map((c) => (
                    <th key={c} className="px-3 py-1.5 text-start">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {out.table.rows.map((r, i) => (
                  <tr key={i} className="border-line border-t">
                    {r.map((v, j) => (
                      <td key={j} className="px-3 py-1">
                        {v === null ? <span className="text-muted">NULL</span> : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}
                {out.table.rows.length === 0 && (
                  <tr>
                    <td className="text-muted px-3 py-2" colSpan={99}>
                      (0 rows)
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </WorkspaceSlot>
  );
}
