import { normalizeLoose, normalizeOutput, type CheckDetail, type CheckResult } from "./types";

/** One row of the real trace: the line just executed and the variables after it. */
export type TraceRow = { line: number; values: Record<string, string | number | boolean> };

const norm = (v: unknown) =>
  String(v ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();

/** Every cell the student filled vs the real trace. */
export function checkTrace(answers: Record<string, string>[], trace: TraceRow[], vars: string[]): CheckResult {
  const details: CheckDetail[] = [];
  trace.forEach((row, i) =>
    vars.forEach((v) => {
      if (!(v in row.values)) return;
      const want = norm(row.values[v]);
      const got = norm(answers[i]?.[v]);
      details.push({
        label: `سطر ${row.line}: ${v}`,
        ok: got === want,
        expected: String(row.values[v]),
        got: answers[i]?.[v] ?? "",
      });
    }),
  );
  const wrong = details.filter((d) => !d.ok);
  return wrong.length === 0
    ? { passed: true, message: "التتبع كله صح 🎉", details }
    : {
        passed: false,
        message: `${wrong.length === 1 ? "خانة واحدة غلط" : `${wrong.length} خانات غلط`} من ${details.length}. أول غلطة: ${wrong[0].label}.`,
        details,
      };
}

/** OutputPredict: exact (after trimming trailing spaces/blank lines) or loose (also spaces + case). */
export function checkPrediction(prediction: string, expected: string, loose = false): CheckResult {
  const f = loose ? normalizeLoose : normalizeOutput;
  const ok = f(prediction) === f(expected) && prediction.trim() !== "";
  return ok
    ? { passed: true, message: "توقعك صح 🎉" }
    : {
        passed: false,
        message: "مش ده الـ output. راجع الكود سطر سطر.",
        details: [{ label: "output", ok: false, expected, got: prediction }],
      };
}
