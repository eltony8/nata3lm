"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { BlockError } from "./BlockError";
import { hashKey, LabRunner } from "./LabBlock";
import { vizSchemas, type VizName } from "./schemas";

/*
 * Each widget is its own chunk: a lesson only downloads the widgets it uses (Mermaid and the
 * code editor are big). They render on the client only; the text description lives in VizFrame.
 */
const load = <P,>(fn: () => Promise<ComponentType<P>>) =>
  dynamic(() => fn().then((C) => ({ default: C })), {
    ssr: false,
    loading: () => <div className="bg-surface-2 my-6 h-48 animate-pulse rounded-[var(--radius-card)]" />,
  });

const Automaton = load(() => import("./viz/Automaton").then((m) => m.Automaton));
const BaseConverter = load(() => import("./viz/BaseConverter").then((m) => m.BaseConverter));
const ArrayViz = load(() => import("./viz/DataStructures").then((m) => m.ArrayViz));
const LinkedListViz = load(() => import("./viz/DataStructures").then((m) => m.LinkedListViz));
const TreeViz = load(() => import("./viz/DataStructures").then((m) => m.TreeViz));
const Diagram = load(() => import("./viz/Diagram").then((m) => m.Diagram));
const HashTableViz = load(() => import("./viz/HashTableViz").then((m) => m.HashTableViz));
const KMap = load(() => import("./viz/KMap").then((m) => m.KMap));
const LogicCircuit = load(() => import("./viz/LogicCircuit").then((m) => m.LogicCircuit));
const LogicGate = load(() => import("./viz/LogicGate").then((m) => m.LogicGate));
const PacketFlow = load(() => import("./viz/PacketFlow").then((m) => m.PacketFlow));
const ParseTree = load(() => import("./viz/ParseTree").then((m) => m.ParseTree));
const SortViz = load(() => import("./viz/SortViz").then((m) => m.SortViz));
const TruthTable = load(() => import("./viz/TruthTable").then((m) => m.TruthTable));
const CodeRunner = load(() => import("./viz/CodeRunner").then((m) => m.CodeRunner));

/** `viz` block from lesson JSON (FR-043): validates props, then renders the widget. */
export function VizBlock({ name, props, locale }: { name: string; props: unknown; locale: string }) {
  if (!(name in vizSchemas))
    return <BlockError locale={locale} name={name} issues={[{ path: [], message: "unknown widget" }]} />;
  const parsed = vizSchemas[name as VizName].safeParse(props);
  if (!parsed.success) return <BlockError locale={locale} name={name} issues={parsed.error.issues} />;
  // Narrowed per case below; `any` keeps the switch readable (every shape was checked above).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = parsed.data as any;

  const body = (() => {
    switch (name as VizName) {
      case "automaton":
        return <Automaton spec={p.spec} input={p.input} title={p.title} />;
      case "base-converter":
        return <BaseConverter value={p.value} from={p.from} />;
      case "code-runner":
        return (
          <CodeRunner lang={p.lang} output={p.output} title={p.title}>
            <pre className="bg-surface-2 overflow-x-auto p-4 font-mono text-sm" dir="ltr">
              <code>{p.code}</code>
            </pre>
          </CodeRunner>
        );
      case "data-structures":
        return p.kind === "array" ? (
          <ArrayViz initial={p.initial} />
        ) : p.kind === "linked-list" ? (
          <LinkedListViz initial={p.initial} />
        ) : (
          <TreeViz initial={p.initial} />
        );
      case "diagram":
        return <Diagram chart={p.chart} title={p.title} />;
      case "hash-table":
        return <HashTableViz size={p.size} probing={p.probing} keys={p.keys} />;
      case "kmap":
        return <KMap vars={p.vars} minterms={p.minterms} dontCares={p.dontCares} interactive={p.interactive} />;
      case "logic-circuit":
        return <LogicCircuit spec={p.spec} title={p.title} />;
      case "logic-gate":
        return <LogicGate type={p.type} inputs={p.inputs} />;
      case "packet-flow":
        return <PacketFlow scenario={p.scenario} />;
      case "parse-tree":
        return <ParseTree grammar={p.grammar} input={p.input} />;
      case "sort":
        return <SortViz algorithm={p.algorithm} array={p.array} />;
      case "truth-table":
        return <TruthTable expr={p.expr} vars={p.vars} title={p.title} />;
      case "trace":
      case "output-predict": {
        const ws =
          name === "trace"
            ? { kind: "trace" as const, code: p.code, vars: p.vars, trace: p.trace, lang: p.lang }
            : { kind: "predict" as const, code: p.code, output: p.output, lang: p.lang, loose: p.loose };
        const title = p.title ?? (locale === "ar" ? (name === "trace" ? "تتبّع الكود" : "توقّع الناتج") : name);
        return (
          <LabRunner
            labKey={`viz-${name}-${hashKey(props)}`}
            config={{ tasks: [{ id: "t1", title, prompt: "", workspace: ws }] }}
          />
        );
      }
    }
  })();

  return <div className="lw">{body}</div>;
}
