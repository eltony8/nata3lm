import { z } from "zod";
import { gateTypes } from "@/lib/viz/gates";
import { sortAlgorithms } from "@/lib/viz/sort";

/**
 * Props for every lesson widget and lab, validated in the browser before rendering (T-011).
 * Block JSON comes from the editor or an import, so a bad prop must show a friendly box,
 * never crash the lesson. Shapes follow the original components (first site).
 */

const nums = z.array(z.number().finite()).max(40);
const str = (max = 500) => z.string().max(max);
const probing = z.enum(["linear", "quadratic", "double", "chaining"]);
const gate = z.enum(gateTypes);

const automaton = z.object({
  spec: z.object({
    states: z.array(str(20)).min(1).max(20),
    start: str(20),
    accept: z.array(str(20)).max(20),
    transitions: z.record(str(20), z.record(str(10), z.union([str(20), z.array(str(20)).max(20)]))),
    positions: z.record(str(20), z.tuple([z.number(), z.number()])).optional(),
  }),
  input: str(100).optional(),
  title: str(200).optional(),
});

const circuitSpec = z.object({
  inputs: z.array(str(10)).min(1).max(8),
  gates: z.array(z.object({ id: str(20), type: gate, in: z.array(str(20)).max(8) })).max(30),
  outputs: z.record(str(10), str(20)),
});

const traceRow = z.object({
  line: z.number().int(),
  values: z.record(str(40), z.union([str(200), z.number(), z.boolean()])),
});

export const vizSchemas = {
  automaton,
  "base-converter": z.object({
    value: str(64).optional(),
    from: z.union([z.literal(2), z.literal(8), z.literal(10), z.literal(16)]).optional(),
  }),
  "code-runner": z.object({ lang: str(20), code: str(20_000), output: str(20_000), title: str(200).optional() }),
  "data-structures": z.object({ kind: z.enum(["array", "linked-list", "tree"]), initial: nums.optional() }),
  diagram: z.object({ chart: str(20_000), title: str(200).optional() }),
  "hash-table": z.object({
    size: z.number().int().min(3).max(31).optional(),
    probing: probing.optional(),
    keys: nums.optional(),
  }),
  kmap: z.object({
    vars: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    minterms: z.array(z.number().int().min(0).max(15)).max(16).optional(),
    dontCares: z.array(z.number().int().min(0).max(15)).max(16).optional(),
    interactive: z.boolean().optional(),
  }),
  "logic-circuit": z.object({ spec: circuitSpec, title: str(200).optional() }),
  "logic-gate": z.object({ type: gate, inputs: z.number().int().min(1).max(4).optional() }),
  "packet-flow": z.object({ scenario: str(60) }),
  "parse-tree": z.object({
    grammar: z.object({ start: str(20), rules: z.record(str(20), z.array(str(200)).max(20)) }),
    input: str(200),
  }),
  sort: z.object({ algorithm: z.enum(sortAlgorithms).optional(), array: nums.optional() }),
  "truth-table": z.object({
    expr: z.union([str(300), z.array(str(300)).max(6)]),
    vars: z.array(str(10)).max(6).optional(),
    title: str(200).optional(),
  }),
  trace: z.object({
    code: str(20_000),
    vars: z.array(str(40)).min(1).max(10),
    trace: z.array(traceRow).min(1).max(60),
    lang: str(20).optional(),
    title: str(200).optional(),
  }),
  "output-predict": z.object({
    code: str(20_000),
    output: str(20_000),
    lang: str(20).optional(),
    loose: z.boolean().optional(),
    title: str(200).optional(),
  }),
} as const;

export type VizName = keyof typeof vizSchemas;
export type VizProps<N extends VizName> = z.infer<(typeof vizSchemas)[N]>;

/* ───────────── Labs ───────────── */

const codeTest = z.object({
  name: str(200).optional(),
  stdin: str(10_000).optional(),
  expected: str(10_000).optional(),
  assert: str(2000).optional(),
});

const dsOp = z.discriminatedUnion("op", [
  z.object({ op: z.literal("insert"), value: z.number() }),
  z.object({ op: z.literal("push"), value: z.number() }),
  z.object({ op: z.literal("pop") }),
  z.object({ op: z.literal("enqueue"), value: z.number() }),
  z.object({ op: z.literal("dequeue") }),
  z.object({ op: z.literal("delete"), value: z.number() }),
]);

/** One task's workspace: which tool the student uses and its settings. */
export const workspaceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("code"),
    lang: z.enum(["python", "javascript"]),
    starter: str(20_000).optional(),
    tests: z.array(codeTest).max(30).optional(),
    solution: str(20_000).optional(),
    stdin: str(10_000).optional(),
  }),
  z.object({
    kind: z.literal("sql"),
    schema: str(20_000),
    seed: str(50_000).optional(),
    solution: str(5000),
    starter: str(5000).optional(),
    ordered: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("circuit"),
    inputs: z.array(str(10)).min(1).max(6),
    outputs: z.array(str(10)).min(1).max(4),
    target: z.record(str(10), str(300)),
    allowedGates: z.array(gate).max(8).optional(),
    maxGates: z.number().int().min(1).max(30).optional(),
    /** Reference board shown after 2 failed attempts. */
    solution: z
      .object({
        gates: z.array(z.object({ id: str(20), type: gate, x: z.number(), y: z.number() })).max(30),
        wires: z.array(z.object({ from: str(40), to: str(40) })).max(80),
      })
      .optional(),
  }),
  z.object({
    kind: z.literal("ds"),
    structure: z.enum(["hash-table", "bst", "stack", "queue", "linked-list"]),
    ops: z.array(dsOp).min(1).max(30),
    initial: nums.optional(),
    size: z.number().int().min(3).max(31).optional(),
    probing: probing.optional(),
  }),
  z.object({
    kind: z.literal("trace"),
    code: str(20_000),
    vars: z.array(str(40)).min(1).max(10),
    trace: z.array(traceRow).min(1).max(60),
    lang: str(20).optional(),
  }),
  z.object({
    kind: z.literal("predict"),
    code: str(20_000),
    output: str(20_000),
    lang: str(20).optional(),
    loose: z.boolean().optional(),
  }),
]);
export type WorkspaceConfig = z.infer<typeof workspaceSchema>;

export const labConfigSchema = z.object({
  title: str(200).optional(),
  tasks: z
    .array(
      z.object({
        id: z
          .string()
          .regex(/^[a-z0-9-]{1,40}$/)
          .optional(),
        title: str(200),
        /** Instructions (Arabic, with English terms). Plain text; blank lines start a new paragraph. */
        prompt: str(5000),
        hints: z.array(str(1000)).max(5).optional(),
        /** Explanation shown after 2 failed attempts and a confirmation. */
        solutionText: str(5000).optional(),
        workspace: workspaceSchema,
      }),
    )
    .min(1)
    .max(15),
});
export type LabConfig = z.infer<typeof labConfigSchema>;

/** Which workspace kinds each lab block kind accepts ("mixed" = any). */
export const labKindWorkspaces: Record<string, WorkspaceConfig["kind"][] | null> = {
  code: ["code"],
  sql: ["sql"],
  circuit: ["circuit"],
  ds: ["ds"],
  trace: ["trace", "predict"],
  mixed: null,
};
