import { describe, expect, it } from "vitest";
import { ExprError, evaluate, minterms, parseExpr, truthTable, variables } from "@/lib/viz/boolean";
import { CircuitError, circuitTable, evalGate, levels, simulate, type CircuitSpec } from "@/lib/viz/gates";
import { BaseError, bitGroups, divisionSteps, formatIn, parseIn, positionalSteps } from "@/lib/viz/base";
import { emptyTable, insertAll, insertSteps, primeBelow } from "@/lib/viz/hash";
import { AutomatonError, closure, isDFA, run, type AutomatonSpec } from "@/lib/viz/automaton";
import { cellsOf, layout, minimize, termOf } from "@/lib/viz/kmap";
import { sortAlgorithms, sortSteps } from "@/lib/viz/sort";
import {
  arrayDeleteSteps,
  arrayInsertSteps,
  arraySearchSteps,
  bstDelete,
  bstDeleteSteps,
  bstFrom,
  bstInsertSteps,
  bstSearchSteps,
  inorder,
  listDeleteSteps,
  listInsertSteps,
  treeLayout,
} from "@/lib/viz/ds";
import { GrammarError, buildOrder, derivation, leaves, parse, type Grammar } from "@/lib/viz/parse";
import { scenarios } from "@/lib/viz/packets";

describe("boolean expressions", () => {
  const ev = (s: string, env: Record<string, boolean>) => evaluate(parseExpr(s), env);

  it("supports every way of writing AND / OR / NOT / XOR", () => {
    const env = { A: true, B: false };
    for (const s of ["A·B", "A*B", "A&B", "A.B", "AB"]) expect(ev(s, env)).toBe(false);
    for (const s of ["A+B", "A|B"]) expect(ev(s, env)).toBe(true);
    for (const s of ["B'", "!B", "~B", "¬B"]) expect(ev(s, env)).toBe(true);
    for (const s of ["A⊕B", "A^B"]) expect(ev(s, env)).toBe(true);
  });

  it("uses NOT > AND > XOR > OR precedence", () => {
    // A + B·C with A=0, B=1, C=0 → 0 (AND before OR)
    expect(ev("A + BC", { A: false, B: true, C: false })).toBe(false);
    // A'B = (A')·B
    expect(ev("A'B", { A: false, B: true })).toBe(true);
    // (AB)' with double prime
    expect(ev("(AB)''", { A: true, B: true })).toBe(true);
    // XOR binds tighter than OR
    expect(ev("A ⊕ B + C", { A: true, B: true, C: true })).toBe(true);
  });

  it("builds the truth table in minterm order", () => {
    const t = truthTable("A·B + C'");
    expect(t.vars).toEqual(["A", "B", "C"]);
    expect(t.rows).toHaveLength(8);
    expect(t.rows.map((r) => (r.outputs[0] ? 1 : 0))).toEqual([1, 0, 1, 0, 1, 0, 1, 1]);
    expect(minterms("A·B + C'")).toEqual([0, 2, 4, 6, 7]);
  });

  it("supports several expressions over the same variables", () => {
    const t = truthTable(["A⊕B", "AB"]);
    expect(t.rows.map((r) => r.outputs.map(Number).join(""))).toEqual(["00", "10", "10", "01"]);
  });

  it("explains bad input in Arabic", () => {
    expect(() => parseExpr("A + ")).toThrow(ExprError);
    expect(() => parseExpr("(A + B")).toThrow(/قوس/);
    expect(() => parseExpr("A $ B")).toThrow(/\$/);
    expect(variables(parseExpr("x1 + x2 x10"))).toEqual(["x1", "x2", "x10"]);
  });
});

describe("gates and circuits", () => {
  it("evaluates every gate", () => {
    const tt = (t: Parameters<typeof evalGate>[0]) =>
      [
        [false, false],
        [false, true],
        [true, false],
        [true, true],
      ]
        .map((i) => Number(evalGate(t, i)))
        .join("");
    expect(tt("AND")).toBe("0001");
    expect(tt("OR")).toBe("0111");
    expect(tt("NAND")).toBe("1110");
    expect(tt("NOR")).toBe("1000");
    expect(tt("XOR")).toBe("0110");
    expect(tt("XNOR")).toBe("1001");
    expect(evalGate("NOT", [true])).toBe(false);
    expect(evalGate("XOR", [true, true, true])).toBe(true);
  });

  const andFromNand: CircuitSpec = {
    inputs: ["A", "B"],
    gates: [
      { id: "n1", type: "NAND", in: ["A", "B"] },
      { id: "n2", type: "NAND", in: ["n1", "n1"] },
    ],
    outputs: { F: "n2" },
  };

  it("simulates a circuit and builds its table", () => {
    expect(simulate(andFromNand, { A: true, B: true }).n2).toBe(true);
    expect(circuitTable(andFromNand).F.map(Number)).toEqual([0, 0, 0, 1]);
    expect(levels(andFromNand)).toMatchObject({ A: 0, n1: 1, n2: 2 });
  });

  it("rejects loops and unknown signals", () => {
    expect(() =>
      levels({
        inputs: ["A"],
        gates: [{ id: "g", type: "AND", in: ["A", "g"] }],
        outputs: { F: "g" },
      }),
    ).toThrow(CircuitError);
    expect(() => levels({ inputs: ["A"], gates: [{ id: "g", type: "NOT", in: ["Z"] }], outputs: { F: "g" } })).toThrow(
      /Z/,
    );
  });
});

describe("base conversion", () => {
  it("parses and formats", () => {
    expect(parseIn("1101", 2)).toBe(13);
    expect(parseIn("ff", 16)).toBe(255);
    expect(parseIn("1010 0101", 2)).toBe(165);
    expect(formatIn(255, 16)).toBe("FF");
    expect(() => parseIn("102", 2)).toThrow(BaseError);
    expect(() => parseIn("FFFFFFFFF", 16)).toThrow(/32 bit/);
  });

  it("division steps read bottom-up give the answer", () => {
    const s = divisionSteps(13, 2);
    expect(s.map((x) => x.remainder)).toEqual([1, 0, 1, 1]);
    expect(
      s
        .map((x) => x.digit)
        .reverse()
        .join(""),
    ).toBe("1101");
    expect(divisionSteps(0, 2)).toHaveLength(1);
  });

  it("positional steps add up", () => {
    const s = positionalSteps("1101", 2);
    expect(s.map((x) => x.value)).toEqual([8, 4, 0, 1]);
    expect(s.reduce((n, x) => n + x.value, 0)).toBe(13);
  });

  it("groups bits for octal and hex", () => {
    expect(
      bitGroups(165, 4)
        .map((g) => g.digit)
        .join(""),
    ).toBe("A5");
    expect(bitGroups(13, 3).map((g) => g.bits)).toEqual(["001", "101"]);
  });
});

describe("hash table", () => {
  it("linear probing walks to the next free slot", () => {
    const cfg = { size: 7, probing: "linear" as const };
    const t = insertAll([10, 17], cfg); // both hash to 3
    expect(t.slots[3]).toBe(10);
    expect(t.slots[4]).toBe(17);
    const { steps } = insertSteps(t, 24, cfg); // 24 mod 7 = 3 → 4 → 5
    expect(steps.filter((s) => s.kind === "probe").map((s) => (s as { index: number }).index)).toEqual([3, 4, 5]);
    expect(steps.at(-1)).toEqual({ kind: "place", index: 5 });
  });

  it("quadratic probing uses i²", () => {
    const cfg = { size: 7, probing: "quadratic" as const };
    const t = insertAll([3, 10, 17], cfg); // 3, 3+1=4, 3+4=7→0
    expect(t.slots[0]).toBe(17);
  });

  it("double hashing uses h2 = R − k mod R", () => {
    expect(primeBelow(7)).toBe(5);
    const cfg = { size: 7, probing: "double" as const };
    const t = insertAll([3, 10], cfg); // 10: h=3 taken, h2 = 5 − 0 = 5 → (3+5) mod 7 = 1
    expect(t.slots[1]).toBe(10);
  });

  it("chaining appends to the bucket", () => {
    const t = insertAll([1, 8, 15], { size: 7, probing: "chaining" });
    expect(t.chains[1]).toEqual([1, 8, 15]);
  });

  it("reports duplicates and a full table without changing it", () => {
    const cfg = { size: 2, probing: "linear" as const };
    const t = insertAll([0, 1], cfg);
    expect(insertSteps(t, 2, cfg).steps.at(-1)).toEqual({ kind: "full" });
    expect(insertSteps(t, 1, cfg).steps.at(-1)?.kind).toBe("duplicate");
    // the original table is never mutated
    expect(t.slots).toEqual([0, 1]);
    expect(insertSteps(emptyTable(3), 5, { size: 3, probing: "linear" }).table.slots).toEqual([null, null, 5]);
  });
});

describe("automata", () => {
  // DFA: strings over {a,b} ending in "ab"
  const dfa: AutomatonSpec = {
    states: ["q0", "q1", "q2"],
    start: "q0",
    accept: ["q2"],
    transitions: { q0: { a: "q1", b: "q0" }, q1: { a: "q1", b: "q2" }, q2: { a: "q1", b: "q0" } },
  };
  // NFA with ε: a* then b
  const nfa: AutomatonSpec = {
    states: ["s", "t", "u"],
    start: "s",
    accept: ["u"],
    transitions: { s: { a: "s", ε: "t" }, t: { b: "u" } },
  };

  it("steps a DFA through the input", () => {
    const r = run(dfa, "abab");
    expect(r.steps.map((s) => s.active[0])).toEqual(["q0", "q1", "q2", "q1", "q2"]);
    expect(r.accepted).toBe(true);
    expect(run(dfa, "aba").accepted).toBe(false);
    expect(isDFA(dfa)).toBe(true);
  });

  it("follows ε-moves in an NFA", () => {
    expect(closure(nfa, ["s"])).toEqual(["s", "t"]);
    expect(run(nfa, "aab").accepted).toBe(true);
    expect(run(nfa, "ba").accepted).toBe(false);
    expect(isDFA(nfa)).toBe(false);
  });

  it("dies on a missing transition", () => {
    const r = run(nfa, "c");
    expect(r.steps.at(-1)?.active).toEqual([]);
    expect(r.accepted).toBe(false);
  });

  it("rejects specs with unknown states", () => {
    expect(() => run({ ...dfa, start: "zz" }, "a")).toThrow(AutomatonError);
  });
});

describe("K-map", () => {
  it("lays out cells in Gray code", () => {
    expect(layout(3).cells).toEqual([
      [0, 1, 3, 2],
      [4, 5, 7, 6],
    ]);
    expect(layout(4).cells[2]).toEqual([12, 13, 15, 14]);
  });

  it("minimises classic examples", () => {
    expect(minimize(3, [1, 3, 5, 7]).expression).toBe("C");
    expect(minimize(2, [0, 1, 2, 3]).expression).toBe("1");
    expect(minimize(3, []).expression).toBe("0");
    // F(A,B,C) = Σm(0,2,4,6) = C' (corners wrap around)
    expect(minimize(3, [0, 2, 4, 6]).expression).toBe("C'");
    // 4-var: Σm(0,2,8,10) = B'D' (the four corners)
    expect(minimize(4, [0, 2, 8, 10]).expression).toBe("B'D'");
  });

  it("uses don't-cares to make bigger groups", () => {
    expect(minimize(3, [1, 3], [5, 7]).expression).toBe("C");
  });

  it("every minterm is covered and no zero is", () => {
    const ones = [0, 1, 2, 5, 6, 7, 8, 9, 10, 14];
    const { implicants } = minimize(4, ones);
    const covered = new Set(implicants.flatMap((i) => cellsOf(4, i)));
    for (const m of ones) expect(covered.has(m)).toBe(true);
    for (const m of covered) expect(ones.includes(m)).toBe(true);
    expect(termOf(3, { value: 0b101, mask: 0b010 })).toBe("AC");
  });
});

describe("sorting", () => {
  it("every algorithm ends sorted and every swap keeps the same numbers", () => {
    const input = [5, 1, 4, 2, 8, 2];
    for (const algo of sortAlgorithms) {
      const steps = sortSteps(input, algo);
      expect(steps.at(-1)!.array).toEqual([1, 2, 2, 4, 5, 8]);
      expect(steps.at(-1)!.sorted).toHaveLength(input.length);
      for (const s of steps) expect([...s.array].sort()).toEqual([...input].sort());
    }
  });
  it("bubble sort stops early on sorted input", () => {
    expect(sortSteps([1, 2, 3], "bubble").filter((s) => s.compare)).toHaveLength(2);
  });
});

describe("data structures", () => {
  it("array insert shifts right, delete shifts left, search stops at the hit", () => {
    expect(arrayInsertSteps([1, 2, 3], 1, 9).at(-1)!.array).toEqual([1, 9, 2, 3]);
    expect(arrayDeleteSteps([1, 2, 3], 0).at(-1)!.array).toEqual([2, 3]);
    const s = arraySearchSteps([4, 7, 9], 7);
    expect(s).toHaveLength(2);
    expect(s.at(-1)!.found).toBe(1);
  });

  it("linked list insert and delete", () => {
    expect(listInsertSteps([1, 2], 0, "head").at(-1)!.list).toEqual([0, 1, 2]);
    expect(listInsertSteps([1, 2], 3, "tail").at(-1)!.list).toEqual([1, 2, 3]);
    expect(listDeleteSteps([1, 2, 3], 2).at(-1)!.list).toEqual([1, 3]);
    expect(listDeleteSteps([1], 5).at(-1)!.note).toMatch(/مش/);
  });

  it("BST insert/search/delete keep the in-order sorted", () => {
    const t = bstFrom([50, 30, 70, 20, 40, 60, 80]);
    expect(inorder(t)).toEqual([20, 30, 40, 50, 60, 70, 80]);
    expect(bstSearchSteps(t, 60).map((s) => s.current)).toEqual([50, 70, 60]);
    expect(inorder(bstInsertSteps(t, 65).at(-1)!.tree)).toContain(65);
    // delete a node with two children: replaced by in-order successor
    const d = bstDelete(t, 50);
    expect(d!.value).toBe(60);
    expect(inorder(d)).toEqual([20, 30, 40, 60, 70, 80]);
    expect(bstDeleteSteps(t, 50).at(-2)!.note).toMatch(/60/);
    const lay = treeLayout(t);
    expect(lay.nodes.find((n) => n.value === 50)).toMatchObject({ x: 3, y: 0 });
    expect(lay.depth).toBe(3);
  });
});

describe("parse trees", () => {
  const g: Grammar = { start: "E", rules: { E: ["T + E", "T"], T: ["id", "( E )"] } };

  it("builds a tree whose leaves are the input", () => {
    const root = parse(g, "id + ( id )");
    expect(leaves(root)).toEqual(["id", "+", "(", "id", ")"]);
    expect(buildOrder(root)[0]).toBe(root.id);
  });

  it("gives the leftmost derivation", () => {
    expect(derivation(parse(g, "id + id"))).toEqual(["E", "T + E", "id + E", "id + T", "id + id"]);
  });

  it("supports ε productions", () => {
    const g2: Grammar = { start: "S", rules: { S: ["a S", "ε"] } };
    expect(leaves(parse(g2, "a a"))).toEqual(["a", "a"]);
  });

  it("says when the input can't be derived", () => {
    expect(() => parse(g, "id +")).toThrow(GrammarError);
  });
});

describe("packet scenarios", () => {
  it("every message goes between known nodes", () => {
    for (const s of Object.values(scenarios)) {
      const ids = new Set(s.nodes.map((n) => n.id));
      for (const m of s.messages) {
        expect(ids.has(m.from)).toBe(true);
        expect(ids.has(m.to)).toBe(true);
      }
    }
  });
});
