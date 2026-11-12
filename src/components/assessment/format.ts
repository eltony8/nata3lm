import type { Locale } from "@/i18n/config";

/** Date and time in the site's time zone (Riyadh), with Latin digits in English. */
export function formatDateTime(d: Date | string | null | undefined, locale: Locale) {
  if (!d) return "";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(new Date(d));
}

export function percent(score: number, max: number) {
  return max > 0 ? Math.round((score * 100) / max) : 0;
}

/** Maps a thrown service error to an action-style code, for server pages. */
export function errorCode(error: unknown): string {
  const e = error as { name?: string; code?: string };
  if (e?.name === "AssessmentError" && e.code) return `assessment.${e.code}`;
  if (e?.name === "ForbiddenError") return "assessment.no_access";
  if (e?.name === "CourseRuleError") return "generic";
  throw error;
}
