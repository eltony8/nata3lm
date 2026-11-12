import { evaluate, parseExpr } from "@/lib/viz/boolean";
import { evalGate, isSingleInput, type GateType } from "@/lib/viz/gates";
import type { CheckDetail, CheckResult } from "./types";

/** What the student built on the board. Pin ids: "in:A", "out:F", "<gateId>:o", "<gateId>:i0". */
export type Board = {
  gates: { id: string; type: GateType; x: number; y: number }[];
  wires: { from: string; to: string }[];
};

export type CircuitTask = {
  inputs: string[];
  outputs: string[];
  /** output name → Boolean expression it must equal, e.g. { F: "A·B" } */
  target: Record<string, string>;
  allowedGates?: GateType[];
  maxGates?: number;
};

export const emptyBoard = (): Board => ({ gates: [], wires: [] });

export const gateInputs = (t: GateType) => (isSingleInput(t) ? 1 : 2);

/** Is `pin` a source (something that produces a signal)? */
export const isSourcePin = (pin: string) => pin.startsWith("in:") || pin.endsWith(":o");

export class BoardError extends Error {}

/** Signal on every output for one assignment of the inputs. */
export function evaluateBoard(
  board: Board,
  values: Record<string, boolean>,
  outputs: string[],
): Record<string, boolean> {
  const byId = new Map(board.gates.map((g) => [g.id, g]));
  const driver = new Map(board.wires.map((w) => [w.to, w.from]));
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();

  const source = (pin: string): boolean => {
    if (pin.startsWith("in:")) {
      const name = pin.slice(3);
      if (!(name in values)) throw new BoardError(`مفيش input اسمه ${name}`);
      return values[name];
    }
    const gateId = pin.slice(0, -2);
    if (memo.has(gateId)) return memo.get(gateId)!;
    const g = byId.get(gateId);
    if (!g) throw new BoardError("فيه سلك متوصل ببوابة اتمسحت");
    if (visiting.has(gateId)) throw new BoardError("فيه loop: سلك راجع لنفس البوابة");
    visiting.add(gateId);
    const ins = Array.from({ length: gateInputs(g.type) }, (_, i) => {
      const from = driver.get(`${g.id}:i${i}`);
      if (!from) throw new BoardError(`بوابة ${g.type} فيها input مش متوصل`);
      return source(from);
    });
    visiting.delete(gateId);
    const v = evalGate(g.type, ins);
    memo.set(gateId, v);
    return v;
  };

  return Object.fromEntries(
    outputs.map((o) => {
      const from = driver.get(`out:${o}`);
      if (!from) throw new BoardError(`الـ output ${o} مش متوصل بحاجة`);
      return [o, source(from)];
    }),
  );
}

/**
 * Live signals for drawing: every gate output and board output that can be computed
 * (undefined where something is unconnected or looped).
 */
export function liveSignals(board: Board, values: Record<string, boolean>, outputs: string[]) {
  const pins: Record<string, boolean | undefined> = {};
  for (const [k, v] of Object.entries(values)) pins[`in:${k}`] = v;
  for (const g of board.gates) {
    try {
      // evaluate this gate as if it were an output
      const b: Board = {
        gates: board.gates,
        wires: [...board.wires.filter((w) => w.to !== "out:__probe"), { from: `${g.id}:o`, to: "out:__probe" }],
      };
      pins[`${g.id}:o`] = evaluateBoard(b, values, ["__probe"]).__probe;
    } catch {
      pins[`${g.id}:o`] = undefined;
    }
  }
  const outs: Record<string, boolean | undefined> = {};
  for (const o of outputs) {
    try {
      outs[o] = evaluateBoard(board, values, [o])[o];
    } catch {
      outs[o] = undefined;
    }
  }
  return { pins, outs };
}

/** Builds the truth table of the board and compares it with the target expressions. */
export function checkCircuit(board: Board, task: CircuitTask): CheckResult {
  if (task.allowedGates) {
    const bad = board.gates.filter((g) => !task.allowedGates!.includes(g.type));
    if (bad.length)
      return {
        passed: false,
        message: `مسموح بس بـ ${task.allowedGates.join(" و ")}. شيل الـ ${[...new Set(bad.map((b) => b.type))].join(" و ")}.`,
      };
  }
  if (task.maxGates !== undefined && board.gates.length > task.maxGates) {
    return {
      passed: false,
      message: `استخدمت ${board.gates.length} بوابات، والمطلوب ${task.maxGates} بالكتير.`,
    };
  }
  const targets = Object.fromEntries(task.outputs.map((o) => [o, parseExpr(task.target[o])]));
  const n = task.inputs.length;
  const details: CheckDetail[] = [];
  try {
    for (let r = 0; r < 1 << n; r++) {
      const values = Object.fromEntries(task.inputs.map((name, j) => [name, Boolean((r >> (n - 1 - j)) & 1)]));
      const got = evaluateBoard(board, values, task.outputs);
      for (const o of task.outputs) {
        const want = evaluate(targets[o], values);
        details.push({
          label: `${task.inputs.map((i) => `${i}=${Number(values[i])}`).join(" ")} → ${o}`,
          ok: got[o] === want,
          expected: String(Number(want)),
          got: String(Number(got[o])),
        });
      }
    }
  } catch (e) {
    if (e instanceof BoardError) return { passed: false, message: e.message };
    throw e;
  }
  const wrong = details.filter((d) => !d.ok).length;
  return wrong === 0
    ? { passed: true, message: "الدايرة صح في كل الحالات 🎉", details }
    : {
        passed: false,
        message: `الدايرة غلط في ${wrong} من ${details.length} حالات. بص على الجدول.`,
        details,
      };
}
