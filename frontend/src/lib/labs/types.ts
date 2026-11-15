/** Result of checking one lab task. Messages are Egyptian Arabic; `details` list each test. */
export type CheckDetail = {
  label: string;
  ok: boolean;
  expected?: string;
  got?: string;
  note?: string;
};
export type CheckResult = { passed: boolean; message: string; details?: CheckDetail[] };

/** Line endings → \n, trailing spaces on each line and trailing blank lines removed. */
export function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n+$/, "")
    .replace(/^\n+/, "");
}

/** Looser: also ignores repeated spaces inside lines and letter case. */
export const normalizeLoose = (s: string) =>
  normalizeOutput(s)
    .replace(/[ \t]+/g, " ")
    .toLowerCase();
