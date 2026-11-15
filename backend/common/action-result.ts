import { ZodError } from "zod";
import { ForbiddenError } from "@/server/common/permissions";
import { InvalidReferenceError } from "@/server/modules/users/service/profiles.service";
import { CourseRuleError } from "@/server/modules/catalog/service/courses.service";
import { UploadRejectedError } from "@/server/modules/lessons/service/files.service";
import { CommerceError } from "@/server/modules/commerce/service/commerce-errors.service";
import { DiscountError } from "@/server/modules/commerce/service/discounts.service";
import { RefundError } from "@/server/modules/commerce/service/refunds.service";
import { AssessmentError } from "@/server/modules/assessments/service/assessments.service";
import { QaError } from "@/server/modules/engagement/service/qa.service";
import { AccountDeletionError } from "@/server/modules/users/service/account-deletion.service";
import { LoyaltyError } from "@/server/modules/loyalty/service/loyalty.service";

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
  /** Discount codes: see DiscountError */
  | `discount.${DiscountError["code"]}`
  /** Assessments: see AssessmentError */
  | `assessment.${AssessmentError["code"]}`
  /** Loyalty points: see LoyaltyError */
  | `loyalty.${LoyaltyError["code"]}`
  /** Account deletion: see AccountDeletionError */
  | `account.${AccountDeletionError["code"]}`
  /** Lesson Q&A: see QaError */
  | `qa.${QaError["code"]}`
  /** Refund eligibility: see RefundError */
  | `refund.${RefundError["code"]}`
  /** Commerce rules: see CommerceError codes */
  | `commerce.${CommerceError["code"]}`
  /** Course rules: see CourseRuleError codes */
  | `course.${CourseRuleError["code"]}`;

export function toActionError(error: unknown): { ok: false; error: ActionError; fields?: Record<string, string> } {
  if (error instanceof ForbiddenError) return { ok: false, error: "forbidden" };
  if (error instanceof CourseRuleError) return { ok: false, error: `course.${error.code}` };
  if (error instanceof UploadRejectedError) return { ok: false, error: `upload.${error.code}` };
  if (error instanceof CommerceError) return { ok: false, error: `commerce.${error.code}` };
  if (error instanceof DiscountError) return { ok: false, error: `discount.${error.code}` };
  if (error instanceof RefundError) return { ok: false, error: `refund.${error.code}` };
  if (error instanceof AssessmentError) return { ok: false, error: `assessment.${error.code}` };
  if (error instanceof QaError) return { ok: false, error: `qa.${error.code}` };
  if (error instanceof AccountDeletionError) return { ok: false, error: `account.${error.code}` };
  if (error instanceof LoyaltyError) return { ok: false, error: `loyalty.${error.code}` };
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
