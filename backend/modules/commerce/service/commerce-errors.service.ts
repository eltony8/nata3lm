/** Business-rule failures in commerce. `code` is mapped to a dictionary message in the UI. */
export class CommerceError extends Error {
  constructor(
    public readonly code:
      | "not_found"
      | "inactive"
      | "already_enrolled"
      | "invalid_plan"
      | "no_installments_left"
      | "wrong_due"
      | "wrong_status"
      | "receipt_invalid"
      | "code_invalid"
      | "code_used"
      | "code_expired"
      | "rate_limited"
      | "term_missing"
      | "invalid_items"
      | "amount_invalid"
      | "topup_closed",
  ) {
    super(code);
    this.name = "CommerceError";
  }
}
