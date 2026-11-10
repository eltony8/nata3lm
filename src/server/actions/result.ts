import { ZodError } from "zod";
import { ForbiddenError } from "@/server/permissions";
import { InvalidReferenceError } from "@/server/services/profiles";
import { CourseRuleError } from "@/server/services/courses";
import { UploadRejectedError } from "@/server/services/files";

/**
 * Every server action returns this shape. The UI maps `error` to a message from the
 * dictionaries (`errors.<code>`); it never shows raw server text.
 */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: ActionError; fields?: Record<string, string> };

export type ActionError =
  | "unauthenticated"
  | "forbidden"
  | "invalid"
  | "not_found"
  | "server"
  /** Upload rejected: wrong type, too big, missing or size mismatch */
  | `upload.${UploadRejectedError["code"]}`
  /** Course rules: see CourseRuleError codes */
  | `course.${CourseRuleError["code"]}`;

export function toActionError(error: unknown): { ok: false; error: ActionError; fields?: Record<string, string> } {
  if (error instanceof ForbiddenError) return { ok: false, error: "forbidden" };
  if (error instanceof CourseRuleError) return { ok: false, error: `course.${error.code}` };
  if (error instanceof UploadRejectedError) return { ok: false, error: `upload.${error.code}` };
  if (error instanceof InvalidReferenceError)
    return { ok: false, error: "invalid", fields: { [error.field]: "invalid" } };
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".") || "_"] = issue.code;
    return { ok: false, error: "invalid", fields };
  }
  console.error("[action] unexpected error", error);
  return { ok: false, error: "server" };
}
