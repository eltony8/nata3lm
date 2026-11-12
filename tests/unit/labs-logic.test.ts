import { describe, expect, it } from "vitest";
import { checkCircuit, emptyBoard, evaluateBoard, liveSignals, type Board } from "@/lib/labs/circuit";
import { checkCode, judgeTest, programFor } from "@/lib/labs/code";
import { compareResults } from "@/lib/labs/sql";
import { checkPrediction, checkTrace, type TraceRow } from "@/lib/labs/trace";
import { buildDsSteps, checkDsStep } from "@/lib/labs/ds";
import { normalizeOutput } from "@/lib/labs/types";
import { extractTasks, taskProblems } from "@/lib/labs/tasks";

/* ───────────── circuits ───────────── */

const notFromNand: Board = {
  gates: [{ id: "n1", type: "NAND", x: 0, y: 0 }],
  wires: [
    { from: "in:A", to: "n1:i0" },
    { from: "in:A", to: "n1:i1" },
    { from: "n1:o", to: "out:F" },
  ],
};
const orFromNand: Board = {
  gates: [
    { id: "a", type: "NAND", x: 0, y: 0 },
    { id: "b", type: "NAND", x: 0, y: 0 },
    { id: "c", type: "NAND", x: 0, y: 0 },
  ],
  wires: [
    { from: "in:A", to: "a:i0" },
    { from: "in:A", to: "a:i1" },
    { from: "in:B", to: "b:i0" },
    { from: "in:B", to: "b:i1" },
    { from: "a:o", to: "c:i0" },
    { from: "b:o", to: "c:i1" },
    { from: "c:o", to: "out:F" },
  ],
};

describe("checkCircuit", () => {
  it("passes a correct NOT and OR built from NAND", () => {
    expect(
      checkCircuit(notFromNand, {
        inputs: ["A"],
        outputs: ["F"],
        target: { F: "A'" },
        allowedGates: ["NAND"],
        maxGates: 1,
      }).passed,
    ).toBe(true);
    expect(
      checkCircuit(orFromNand, {
        inputs: ["A", "B"],
        outputs: ["F"],
        target: { F: "A + B" },
        allowedGates: ["NAND"],
      }).passed,
    ).toBe(true);
  });

  it("reports the wrong rows of the truth table", () => {
    const r = checkCircuit(notFromNand, { inputs: ["A"], outputs: ["F"], target: { F: "A" } });
    expect(r.passed).toBe(false);
    expect(r.details!.filter((d) => !d.ok)).toHaveLength(2);
  });

  it("enforces allowed gates and the gate limit", () => {
    const withAnd: Board = { ...notFromNand, gates: [{ id: "n1", type: "AND", x: 0, y: 0 }] };
    expect(
      checkCircuit(withAnd, {
        inputs: ["A"],
        outputs: ["F"],
        target: { F: "A" },
        allowedGates: ["NAND"],
      }).message,
    ).toMatch(/مسموح/);
    expect(
      checkCircuit(orFromNand, {
        inputs: ["A", "B"],
        outputs: ["F"],
        target: { F: "A+B" },
        maxGates: 2,
      }).message,
    ).toMatch(/3/);
  });

  it("explains unconnected pins and loops instead of crashing", () => {
    expect(checkCircuit(emptyBoard(), { inputs: ["A"], outputs: ["F"], target: { F: "A" } }).message).toMatch(
      /مش متوصل/,
    );
    const half: Board = {
      gates: [{ id: "n1", type: "NAND", x: 0, y: 0 }],
      wires: [
        { from: "in:A", to: "n1:i0" },
        { from: "n1:o", to: "out:F" },
      ],
    };
    expect(checkCircuit(half, { inputs: ["A"], outputs: ["F"], target: { F: "A'" } }).message).toMatch(
      /input مش متوصل/,
    );
    const loop: Board = {
      gates: [{ id: "n1", type: "NAND", x: 0, y: 0 }],
      wires: [
        { from: "in:A", to: "n1:i0" },
        { from: "n1:o", to: "n1:i1" },
        { from: "n1:o", to: "out:F" },
      ],
    };
    expect(checkCircuit(loop, { inputs: ["A"], outputs: ["F"], target: { F: "A" } }).message).toMatch(/loop/);
  });

  it("live signals mark unknown parts as undefined", () => {
    expect(evaluateBoard(notFromNand, { A: true }, ["F"]).F).toBe(false);
    const s = liveSignals({ ...notFromNand, wires: notFromNand.wires.slice(0, 1) }, { A: true }, ["F"]);
    expect(s.outs.F).toBeUndefined();
    expect(s.pins["n1:o"]).toBeUndefined();
  });
});

/* ───────────── code ───────────── */

describe("checkCode", () => {
  it("compares stdout ignoring trailing spaces and blank lines", () => {
    expect(normalizeOutput("1 \r\n2\n\n")).toBe("1\n2");
    const r = checkCode([{ test: { stdin: "5", expected: "15" }, result: { stdout: "15\n", ms: 1 } }]);
    expect(r.passed).toBe(true);
  });

  it("fails on wrong output, errors, failed asserts and timeouts", () => {
    const wrong = judgeTest({ test: { expected: "15" }, result: { stdout: "14", ms: 1 } }, 0);
    expect(wrong).toMatchObject({ ok: false, expected: "15", got: "14" });
    expect(
      judgeTest(
        {
          test: { assert: "assert f() == 1" },
          result: { stdout: "", error: "AssertionError", ms: 1 },
        },
        0,
      ).note,
    ).toMatch(/assert/);
    expect(judgeTest({ test: {}, result: { stdout: "", error: "NameError: x", ms: 1 } }, 0).note).toMatch(/error/);
    expect(judgeTest({ test: {}, result: { stdout: "", timedOut: true, ms: 5000 } }, 0).note).toMatch(/5 ثواني/);
    const r = checkCode([
      { test: { expected: "1" }, result: { stdout: "1", ms: 1 } },
      { test: { expected: "2" }, result: { stdout: "3", ms: 1 } },
    ]);
    expect(r.passed).toBe(false);
    expect(r.message).toMatch(/1 من 2/);
  });

  it("appends assert tests after the student's code", () => {
    expect(programFor("def f(): return 1", { assert: "assert f() == 1" })).toBe(
      "def f(): return 1\n\nassert f() == 1\n",
    );
    expect(programFor("x", { stdin: "1" })).toBe("x");
  });
});

/* ───────────── SQL ───────────── */

describe("compareResults", () => {
  const want = {
    columns: ["name", "grade"],
    rows: [
      ["Omar", 91],
      ["Ali", 85],
    ] as (string | number)[][],
  };
  it("is order-insensitive by default", () => {
    expect(
      compareResults(
        {
          columns: ["n", "g"],
          rows: [
            ["Ali", 85],
            ["Omar", 91],
          ],
        },
        want,
      ).passed,
    ).toBe(true);
  });
  it("can require the order", () => {
    const r = compareResults(
      {
        columns: ["n", "g"],
        rows: [
          ["Ali", 85],
          ["Omar", 91],
        ],
      },
      want,
      { ordered: true },
    );
    expect(r.passed).toBe(false);
    expect(r.message).toMatch(/ORDER BY/);
  });
  it("explains column/row count and value differences", () => {
    expect(compareResults({ columns: ["name"], rows: [["Omar"], ["Ali"]] }, want).message).toMatch(/أعمدة/);
    expect(compareResults({ columns: ["a", "b"], rows: [["Omar", 91]] }, want).message).toMatch(/صفوف/);
    expect(
      compareResults(
        {
          columns: ["a", "b"],
          rows: [
            ["Omar", 91],
            ["Ali", 80],
          ],
        },
        want,
      ).passed,
    ).toBe(false);
  });
  it("treats 1 and 1.0 as equal, and NULLs as equal", () => {
    expect(
      compareResults({ columns: ["x"], rows: [[1.0], [null]] }, { columns: ["x"], rows: [[1], [null]] }).passed,
    ).toBe(true);
  });
});

/* ───────────── trace / predict ───────────── */

describe("trace and output prediction", () => {
  const trace: TraceRow[] = [
    { line: 1, values: { sum: 0 } },
    { line: 2, values: { i: 1, sum: 0 } },
  ];
  it("checks every filled cell, loosely (spaces, quotes, case)", () => {
    expect(checkTrace([{ sum: "0" }, { i: " 1 ", sum: "0" }], trace, ["i", "sum"]).passed).toBe(true);
    const r = checkTrace([{ sum: "0" }, { i: "2", sum: "0" }], trace, ["i", "sum"]);
    expect(r.passed).toBe(false);
    expect(r.message).toMatch(/سطر 2: i/);
  });
  it("predictions ignore trailing whitespace; loose mode ignores case and spaces", () => {
    expect(checkPrediction("12\n7\n", "12\n7").passed).toBe(true);
    expect(checkPrediction("12 7", "12\n7").passed).toBe(false);
    expect(checkPrediction("HELLO  World", "hello world", true).passed).toBe(true);
    expect(checkPrediction("", "").passed).toBe(false);
  });
});

/* ───────────── DsLab ───────────── */

describe("DsLab steps", () => {
  it("hash table: the correct slot follows linear probing", () => {
    const steps = buildDsSteps(
      "hash-table",
      [10, 22, 31, 4, 15].map((value) => ({ op: "insert" as const, value })),
      { size: 7 },
    );
    expect(steps.map((s) => s.correct)).toEqual(["slot:3", "slot:1", "slot:4", "slot:5", "slot:2"]);
    expect(checkDsStep(steps[2], "slot:3").passed).toBe(false);
    expect(checkDsStep(steps[2], "slot:4").passed).toBe(true);
  });
  it("BST: the spot is the empty child reached from the root", () => {
    const steps = buildDsSteps(
      "bst",
      [50, 30, 70, 40, 35].map((value) => ({ op: "insert" as const, value })),
    );
    expect(steps.map((s) => s.correct)).toEqual(["root", "left:50", "right:50", "right:30", "left:40"]);
  });
  it("stack pops the top, queue dequeues the front", () => {
    const st = buildDsSteps("stack", [{ op: "push", value: 5 }, { op: "pop" }, { op: "pop" }], {
      initial: [3, 8],
    });
    expect(st.map((s) => s.correct)).toEqual(["end", "item:2", "item:1"]);
    const q = buildDsSteps("queue", [{ op: "enqueue", value: 9 }, { op: "dequeue" }], {
      initial: [1, 2],
    });
    expect(q.map((s) => s.correct)).toEqual(["end", "item:0"]);
  });
  it("sorted linked list insert and delete", () => {
    const l = buildDsSteps(
      "linked-list",
      [
        { op: "insert", value: 0 },
        { op: "insert", value: 6 },
        { op: "delete", value: 3 },
      ],
      { initial: [3, 8] },
    );
    expect(l.map((s) => s.correct)).toEqual(["start", "item:1", "item:1"]);
  });
});

/* ───────────── task list ───────────── */

describe("lab tasks in lab.mdx", () => {
  it("reads ids and titles in order", () => {
    expect(extractTasks('<Task id="a" title="One">x</Task>\n<Task title="Two" id="b">')).toEqual([
      { id: "a", title: "One" },
      { id: "b", title: "Two" },
    ]);
  });
  it("reports missing attributes, duplicates, and empty labs", () => {
    expect(taskProblems("no tasks")).toHaveLength(1);
    expect(taskProblems('<Task id="a">')[0]).toMatch(/title/);
    expect(taskProblems('<Task id="a" title="x"><Task id="a" title="y">')[0]).toMatch(/نفس الـ id/);
  });
});
