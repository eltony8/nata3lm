import type { CheckResult } from "./types";

export type ResultSet = { columns: string[]; rows: (string | number | null)[][] };

const cell = (v: unknown) =>
  v === null || v === undefined ? "NULL" : typeof v === "number" ? String(Number(v.toFixed(6))) : String(v);
const rowKey = (r: unknown[]) => r.map(cell).join("\u0001");

/** Compares the student's result with the expected one. Column names are not compared, only count and values. */
export function compareResults(got: ResultSet, expected: ResultSet, { ordered = false } = {}): CheckResult {
  if (got.columns.length !== expected.columns.length) {
    return {
      passed: false,
      message: `النتيجة فيها ${got.columns.length} أعمدة، والمطلوب ${expected.columns.length} (${expected.columns.join(", ")}).`,
    };
  }
  if (got.rows.length !== expected.rows.length) {
    return {
      passed: false,
      message: `النتيجة فيها ${got.rows.length} صفوف، والمطلوب ${expected.rows.length}.`,
    };
  }
  const a = got.rows.map(rowKey);
  const b = expected.rows.map(rowKey);
  if (ordered) {
    const i = a.findIndex((k, j) => k !== b[j]);
    return i < 0
      ? { passed: true, message: "النتيجة مظبوطة بالترتيب 🎉" }
      : {
          passed: false,
          message: `الصف رقم ${i + 1} مختلف${a.slice().sort().join() === b.slice().sort().join() ? "، الترتيب بس اللي غلط (ORDER BY؟)" : ""}.`,
        };
  }
  const sa = [...a].sort();
  const sb = [...b].sort();
  const same = sa.every((k, i) => k === sb[i]);
  return same
    ? { passed: true, message: "النتيجة مظبوطة 🎉" }
    : { passed: false, message: "عدد الصفوف صح بس القيم مختلفة." };
}
