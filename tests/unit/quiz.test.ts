import { describe, expect, it } from "vitest";
import { gradeAttempt, isCorrect, seededShuffle, validateQuestion } from "@shared/quiz";

const base = { promptEn: "Q?", promptAr: "س؟", explanationAr: "شرح" };

describe("validateQuestion", () => {
  it("accepts each of the 6 types with a consistent answer", () => {
    expect(() => validateQuestion({ ...base, type: "single", data: { options: ["a", "b"] }, answer: 1 })).not.toThrow();
    expect(() =>
      validateQuestion({ ...base, type: "multiple", data: { options: ["a", "b", "c"] }, answer: [0, 2] }),
    ).not.toThrow();
    expect(() => validateQuestion({ ...base, type: "truefalse", data: {}, answer: false })).not.toThrow();
    expect(() =>
      validateQuestion({ ...base, type: "order", data: { items: ["x", "y", "z"] }, answer: [2, 0, 1] }),
    ).not.toThrow();
    expect(() =>
      validateQuestion({ ...base, type: "match", data: { left: ["a", "b"], right: ["1", "2"] }, answer: [1, 0] }),
    ).not.toThrow();
    expect(() =>
      validateQuestion({ ...base, type: "fill", data: { template: "TCP is ___" }, answer: ["reliable"] }),
    ).not.toThrow();
  });

  it("rejects answers that don't fit the data", () => {
    expect(() => validateQuestion({ ...base, type: "single", data: { options: ["a", "b"] }, answer: 2 })).toThrow();
    expect(() =>
      validateQuestion({ ...base, type: "multiple", data: { options: ["a", "b"] }, answer: [0, 0] }),
    ).toThrow();
    expect(() => validateQuestion({ ...base, type: "order", data: { items: ["x", "y"] }, answer: [0, 0] })).toThrow();
    expect(() => validateQuestion({ ...base, type: "fill", data: { template: "no blank" }, answer: ["x"] })).toThrow();
    expect(() => validateQuestion({ ...base, promptAr: "", type: "truefalse", data: {}, answer: true })).toThrow();
  });
});

describe("isCorrect", () => {
  it("grades every type and treats malformed responses as wrong", () => {
    expect(isCorrect("single", 1, 1)).toBe(true);
    expect(isCorrect("single", 1, "1")).toBe(false);
    expect(isCorrect("multiple", [0, 2], [2, 0])).toBe(true);
    expect(isCorrect("multiple", [0, 2], [0])).toBe(false);
    expect(isCorrect("truefalse", false, false)).toBe(true);
    expect(isCorrect("order", [2, 0, 1], [2, 0, 1])).toBe(true);
    expect(isCorrect("order", [2, 0, 1], [0, 1, 2])).toBe(false);
    expect(isCorrect("match", [1, 0], [1, 0])).toBe(true);
    expect(isCorrect("fill", ["Reliable", "connection oriented"], "  connection   ORIENTED ")).toBe(true);
    expect(isCorrect("fill", ["reliable"], "fast")).toBe(false);
  });
});

describe("gradeAttempt and shuffle", () => {
  it("sums points; unanswered earns 0", () => {
    const g = gradeAttempt(
      [
        { id: "a", type: "single", answer: 0, points: 2 },
        { id: "b", type: "truefalse", answer: true, points: 1 },
        { id: "c", type: "fill", answer: ["x"], points: 3 },
      ],
      { a: 0, b: false },
    );
    expect(g).toMatchObject({ score: 2, maxScore: 6 });
  });

  it("shuffles deterministically per seed and keeps every item", () => {
    const items = ["a", "b", "c", "d", "e", "f"];
    expect(seededShuffle(items, "seed-1")).toEqual(seededShuffle(items, "seed-1"));
    expect(seededShuffle(items, "seed-1").sort()).toEqual(items);
  });
});
