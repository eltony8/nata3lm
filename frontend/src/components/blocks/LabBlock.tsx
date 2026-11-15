"use client";

import type { ReactNode } from "react";
import { LabShell } from "./labs/LabShell";
import { Hint, Solution, Task } from "./labs/Task";
import { CodeLab } from "./labs/CodeLab";
import { SqlLab } from "./labs/SqlLab";
import { CircuitLab } from "./labs/CircuitLab";
import { DsLab } from "./labs/DsLab";
import { OutputPredict, TraceLab } from "./labs/PredictLabs";
import { labConfigSchema, labKindWorkspaces, type LabConfig, type WorkspaceConfig } from "./schemas";
import { BlockError } from "./BlockError";

/** Stable short key from the block's JSON, so saved work survives reloads (labs have no id of their own). */
export function hashKey(value: unknown) {
  const s = JSON.stringify(value);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function Workspace({ ws }: { ws: WorkspaceConfig }) {
  switch (ws.kind) {
    case "code":
      return <CodeLab lang={ws.lang} starter={ws.starter} tests={ws.tests} solution={ws.solution} stdin={ws.stdin} />;
    case "sql":
      return (
        <SqlLab schema={ws.schema} seed={ws.seed} solution={ws.solution} starter={ws.starter} ordered={ws.ordered} />
      );
    case "circuit":
      return (
        <CircuitLab
          inputs={ws.inputs}
          outputs={ws.outputs}
          target={ws.target}
          allowedGates={ws.allowedGates}
          maxGates={ws.maxGates}
          solution={ws.solution}
        />
      );
    case "ds":
      return <DsLab structure={ws.structure} ops={ws.ops} initial={ws.initial} size={ws.size} probing={ws.probing} />;
    case "trace":
      return <TraceLab code={ws.code} vars={ws.vars} trace={ws.trace} lang={ws.lang} />;
    case "predict":
      return <OutputPredict code={ws.code} output={ws.output} lang={ws.lang} loose={ws.loose} />;
  }
}

function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i} className="mb-3 leading-relaxed whitespace-pre-line">
            {p}
          </p>
        ))}
    </>
  );
}

/** Renders a validated lab config: tasks unlock one after the other; pass/fail is shown to the student only. */
export function LabRunner({ config, labKey }: { config: LabConfig; labKey: string }) {
  const tasks = config.tasks.map((t, i) => ({ ...t, id: t.id ?? `t${i + 1}` }));
  return (
    <div className="lw border-line bg-surface my-6 rounded-[var(--radius-card)] border p-4 sm:p-5">
      {config.title && <h3 className="font-display text-ink mb-4 text-lg font-black">🧪 {config.title}</h3>}
      <LabShell labKey={labKey} tasks={tasks.map((t) => ({ id: t.id, title: t.title }))} mode="inline">
        <div className="flex flex-col gap-6">
          {tasks.map((t) => (
            <Task key={t.id} id={t.id} title={t.title}>
              <Paragraphs text={t.prompt} />
              {(t.hints ?? []).map((h, i) => (
                <Hint key={i}>{h}</Hint>
              ))}
              {t.solutionText && (
                <Solution>
                  <Paragraphs text={t.solutionText} />
                </Solution>
              )}
              <Workspace ws={t.workspace} />
            </Task>
          ))}
        </div>
      </LabShell>
    </div>
  );
}

/** `lab` block from lesson JSON (FR-083). */
export function LabBlock({ kind, config, locale }: { kind: string; config: unknown; locale: string }): ReactNode {
  const parsed = labConfigSchema.safeParse(config);
  if (!parsed.success) return <BlockError locale={locale} name={`lab: ${kind}`} issues={parsed.error.issues} />;
  const allowed = labKindWorkspaces[kind];
  const wrong = allowed ? parsed.data.tasks.find((t) => !allowed.includes(t.workspace.kind)) : undefined;
  if (wrong)
    return (
      <BlockError
        locale={locale}
        name={`lab: ${kind}`}
        issues={[
          { path: ["tasks", "workspace", "kind"], message: `"${wrong.workspace.kind}" isn't allowed in a ${kind} lab` },
        ]}
      />
    );
  return <LabRunner config={parsed.data} labKey={`lab-${kind}-${hashKey(config)}`} />;
}
