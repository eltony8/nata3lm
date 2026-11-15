import { normalizeOutput, type CheckDetail, type CheckResult } from "./types";
import type { RunResult } from "@/lib/runners/types";

/**
 * One hidden test. Either:
 *  - stdin/expected: run the program with this input and compare stdout, or
 *  - assert: code appended after the student's code (e.g. "assert add(2, 3) == 5"); passes if nothing throws.
 */
export type CodeTest = { name?: string; stdin?: string; expected?: string; assert?: string };

export type TestRun = { test: CodeTest; result: RunResult };

/** The source actually executed for a test. */
export const programFor = (code: string, test: CodeTest) => (test.assert ? `${code}\n\n${test.assert}\n` : code);

export function judgeTest({ test, result }: TestRun, index: number): CheckDetail {
  const label = test.name ?? `Test ${index + 1}`;
  if (result.timedOut) return { label, ok: false, note: "الكود أخد أكتر من 5 ثواني (غالباً loop مش بيخلص)" };
  if (result.error) {
    const isAssert = test.assert && /AssertionError|assert/i.test(result.error);
    return {
      label,
      ok: false,
      note: isAssert ? "الـ assert فشل: النتيجة مش زي المتوقع" : "الكود وقع بـ error",
      got: result.error.split("\n").slice(-3).join("\n"),
    };
  }
  if (test.expected !== undefined) {
    const ok = normalizeOutput(result.stdout) === normalizeOutput(test.expected);
    return { label, ok, expected: test.expected, got: result.stdout };
  }
  return { label, ok: true };
}

export function checkCode(runs: TestRun[]): CheckResult {
  const details = runs.map(judgeTest);
  const passed = details.filter((d) => d.ok).length;
  if (passed === details.length)
    return { passed: true, message: `كل الـ tests عدّت (${passed}/${details.length}) 🎉`, details };
  const first = details.find((d) => !d.ok)!;
  return {
    passed: false,
    message: `${passed} من ${details.length} tests عدّت. ${first.note ?? "الـ output مش زي المتوقع."}`,
    details,
  };
}
