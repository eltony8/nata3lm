import { bstInsert, type BST } from "@/lib/viz/ds";
import { emptyTable, insertSteps, type HashTable, type Probing } from "@/lib/viz/hash";
import type { CheckResult } from "./types";

/**
 * DsLab: the student performs each operation by clicking the right spot.
 * Every step has the state before it, the clickable targets, the correct target and the state after.
 */
export type DsStructure = "hash-table" | "bst" | "stack" | "queue" | "linked-list";

export type DsOp =
  | { op: "insert"; value: number } // hash-table, bst, linked-list (sorted insert)
  | { op: "push"; value: number }
  | { op: "pop" }
  | { op: "enqueue"; value: number }
  | { op: "dequeue" }
  | { op: "delete"; value: number }; // linked-list

export type DsState =
  { kind: "hash"; table: HashTable; size: number } | { kind: "bst"; tree: BST } | { kind: "seq"; items: number[] };

export type DsStep = { prompt: string; before: DsState; correct: string; after: DsState };

/** Target ids: hash "slot:3"; bst "left:40" / "right:40" / "root"; seq "item:2" (an element) or "end" / "start". */
export function buildDsSteps(
  structure: DsStructure,
  ops: DsOp[],
  opts: { size?: number; probing?: Probing; initial?: number[] } = {},
): DsStep[] {
  const steps: DsStep[] = [];
  if (structure === "hash-table") {
    const size = opts.size ?? 7;
    const cfg = { size, probing: opts.probing ?? "linear" };
    let table = emptyTable(size);
    for (const o of opts.initial ?? []) table = insertSteps(table, o, cfg).table;
    for (const o of ops) {
      if (o.op !== "insert") continue;
      const r = insertSteps(table, o.value, cfg);
      const place = r.steps.find((s) => s.kind === "place" || s.kind === "chain") as { index: number } | undefined;
      if (!place) continue;
      steps.push({
        prompt: `فين الـ key ${o.value} هيتحط؟ (h(k) = k mod ${size}، ${cfg.probing === "linear" ? "linear probing" : cfg.probing})`,
        before: { kind: "hash", table, size },
        correct: `slot:${place.index}`,
        after: { kind: "hash", table: r.table, size },
      });
      table = r.table;
    }
    return steps;
  }
  if (structure === "bst") {
    let tree = (opts.initial ?? []).reduce<BST>((t, v) => bstInsert(t, v), null);
    for (const o of ops) {
      if (o.op !== "insert") continue;
      let correct = "root";
      let n = tree;
      while (n) {
        const goLeft = o.value < n.value;
        const child = goLeft ? n.left : n.right;
        if (!child) {
          correct = `${goLeft ? "left" : "right"}:${n.value}`;
          break;
        }
        n = child;
      }
      const after = bstInsert(tree, o.value);
      steps.push({
        prompt: `دوس على المكان اللي ${o.value} هيتحط فيه`,
        before: { kind: "bst", tree },
        correct,
        after: { kind: "bst", tree: after },
      });
      tree = after;
    }
    return steps;
  }
  // stack / queue / linked-list: a sequence; index 0 = bottom / front / head
  let items = [...(opts.initial ?? [])];
  for (const o of ops) {
    const before: DsState = { kind: "seq", items };
    if (o.op === "push" || o.op === "enqueue") {
      const next = [...items, o.value];
      steps.push({
        prompt: `${o.op === "push" ? "push" : "enqueue"}(${o.value}): هيتحط فين؟`,
        before,
        correct: "end",
        after: { kind: "seq", items: next },
      });
      items = next;
    } else if (o.op === "pop" || o.op === "dequeue") {
      if (!items.length) continue;
      const i = o.op === "pop" ? items.length - 1 : 0;
      const next = items.filter((_, j) => j !== i);
      steps.push({
        prompt: `${o.op}(): أنهي عنصر هيطلع؟`,
        before,
        correct: `item:${i}`,
        after: { kind: "seq", items: next },
      });
      items = next;
    } else if (o.op === "insert" && structure === "linked-list") {
      // sorted insert: click the node it goes after, or "start"
      let pos = 0;
      while (pos < items.length && items[pos] < o.value) pos++;
      const next = [...items.slice(0, pos), o.value, ...items.slice(pos)];
      steps.push({
        prompt: `insert(${o.value}) في list مترتبة: دوس على الـ node اللي هيتحط بعدها (أو البداية)`,
        before,
        correct: pos === 0 ? "start" : `item:${pos - 1}`,
        after: { kind: "seq", items: next },
      });
      items = next;
    } else if (o.op === "delete") {
      const i = items.indexOf(o.value);
      if (i < 0) continue;
      const next = items.filter((_, j) => j !== i);
      steps.push({
        prompt: `delete(${o.value}): دوس على الـ node اللي هتتمسح`,
        before,
        correct: `item:${i}`,
        after: { kind: "seq", items: next },
      });
      items = next;
    }
  }
  return steps;
}

export function checkDsStep(step: DsStep, clicked: string): CheckResult {
  return clicked === step.correct
    ? { passed: true, message: "صح ✓" }
    : { passed: false, message: "مش ده المكان. فكّر تاني في القاعدة." };
}
