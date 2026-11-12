"use client";
import { useEffect, useId, useState } from "react";
import { Loader2, Terminal } from "lucide-react";
import { cn } from "@/components/blocks/shared/cn";
import { checkCode, programFor, type CodeTest } from "@/lib/labs/code";
import { useSavedWork } from "@/lib/labs/storage";
import { getRunner, runnerLabel, type RunResult, type RunnerLang } from "@/lib/runners";
import { CodeEditor } from "./CodeEditor";
import { useTask, useWorkspace } from "./context";
import { WorkspaceSlot } from "./Task";

type Lang = RunnerLang | "java" | "cpp";

/**
 * <CodeLab lang="python" starter={`def add(a, b):\n    pass`} tests={[{ assert: "assert add(2, 3) == 5" }]} solution={`…`} />
 * Code runs in a Web Worker with a 5 s timeout. Java/C++ need the Phase 2 server runner.
 */
export function CodeLab({
  lang,
  starter = "",
  tests = [],
  solution,
  stdin: defaultStdin = "",
}: {
  lang: Lang;
  starter?: string;
  tests?: CodeTest[];
  solution?: string;
  stdin?: string;
}) {
  const { taskKey } = useTask();
  const [code, setCode, resetCode] = useSavedWork(`${taskKey}:code`, starter);
  const [stdin, setStdin] = useState(defaultStdin);
  const [showStdin, setShowStdin] = useState(!!defaultStdin);
  const [out, setOut] = useState<RunResult | null>(null);
  // JavaScript is tiny: get it ready right away. Python (Pyodide, ≈10 MB) waits for the first "Run",
  // so opening a lab on mobile data doesn't download it for nothing.
  const eager = lang === "javascript";
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">(eager ? "loading" : "idle");
  const id = useId();
  const supported = lang === "python" || lang === "javascript";
  useEffect(() => {
    if (!eager) return;
    getRunner(lang)
      .warmUp()
      .then(() => setState("ready"))
      .catch(() => setState("error"));
  }, [lang, eager]);

  const execute = async (src: string, input: string) => {
    setState("loading");
    try {
      const r = await getRunner(lang as RunnerLang).run(src, { stdin: input });
      setState("ready");
      return r;
    } catch (e) {
      setState("error");
      return {
        stdout: "",
        error: `مقدرناش نشغّل ${runnerLabel[lang as RunnerLang]}: ${(e as Error).message}`,
        ms: 0,
      } as RunResult;
    }
  };

  useWorkspace({
    run: supported
      ? async () => {
          setOut(await execute(code, stdin));
        }
      : undefined,
    check: supported
      ? async () => {
          const runs = [];
          for (const t of tests) runs.push({ test: t, result: await execute(programFor(code, t), t.stdin ?? "") });
          const last = runs.at(-1)?.result;
          if (last) setOut(last);
          return tests.length ? checkCode(runs) : { passed: true, message: "مفيش tests للمهمة دي ✓" };
        }
      : undefined,
    showSolution: solution ? () => setCode(solution) : undefined,
    reset: () => {
      resetCode();
      setOut(null);
    },
  });

  return (
    <WorkspaceSlot>
      <div className="grid gap-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted font-mono uppercase">{lang}</span>
          {/* plain swap (no exit animation): the status must update even when animations are paused */}
          <span aria-live="polite">
            {state === "idle" && supported && (
              <span className="text-muted">الـ Python هيتحمّل أول ما تدوس “شغّل” (حوالي 10MB)</span>
            )}
            {state === "loading" && (
              <span className="text-muted inline-flex items-center gap-1.5">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> بنجهّز{" "}
                {runnerLabel[lang as RunnerLang] ?? lang}…
              </span>
            )}
            {state === "ready" && (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <span className="size-2 rounded-full bg-current" /> جاهز
              </span>
            )}
            {state === "error" && (
              <span className="text-[var(--mistake-ink)]">الـ runtime مش راضي يحمّل. اتأكد من النت وجرّب تاني.</span>
            )}
          </span>
        </div>

        {!supported && (
          <p className="rounded-xl bg-[color-mix(in_srgb,var(--note)_12%,var(--surface))] p-3 text-sm">
            تشغيل {lang === "java" ? "Java" : "C++"} هيبقى متاح قريب. دلوقتي استخدم TraceLab و OutputPredict للمادة دي.
          </p>
        )}

        <CodeEditor
          value={code}
          onChange={setCode}
          lang={lang === "python" ? "python" : "javascript"}
          label="الكود بتاعك"
        />

        {supported && (
          <div>
            <button
              type="button"
              onClick={() => setShowStdin((v) => !v)}
              aria-expanded={showStdin}
              className="text-muted hover:text-ink text-sm"
            >
              {showStdin ? "▾" : "▸"} input للبرنامج (stdin)
            </button>
            {showStdin && (
              <textarea
                id={`${id}-stdin`}
                dir="ltr"
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                rows={3}
                aria-label="stdin"
                className="border-line bg-bg mt-1 w-full rounded-xl border p-2 font-mono text-sm"
              />
            )}
          </div>
        )}

        <div
          className="overflow-hidden rounded-2xl bg-[var(--terminal-bg)] text-[var(--terminal-ink)]"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--terminal-muted)]">
            <Terminal className="size-3.5" aria-hidden="true" /> Output
            {out && <span className="ms-auto">{out.timedOut ? "timeout" : `${out.ms} ms`}</span>}
          </div>
          <pre
            dir="ltr"
            className={cn("max-h-64 min-h-16 overflow-auto px-3 pb-3 font-mono text-[13px] whitespace-pre-wrap")}
          >
            {!out && <span className="text-[var(--terminal-muted)]">دوس “شغّل” عشان تشوف الـ output هنا</span>}
            {out?.stdout}
            {out?.error && <span className="text-rose-300">{(out.stdout ? "\n" : "") + out.error}</span>}
            {out?.timedOut && (
              <span className="text-amber-300">الكود أخد أكتر من 5 ثواني ووقفناه (غالباً loop مش بيخلص).</span>
            )}
          </pre>
        </div>
      </div>
    </WorkspaceSlot>
  );
}
