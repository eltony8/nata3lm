# Assumptions and open questions

Version 1.0 · 2026-11-10

## Assumptions approved by the owner (now business rules)

| ID  | Assumption                                                                                  | Became   |
| --- | ------------------------------------------------------------------------------------------- | -------- |
| A1  | Deleting an account erases personal data and keeps payment records without identifiers      | RULE-019 |
| A2  | Marketer commission is set per marketer, no default                                         | RULE-009 |
| A3  | Installment refunds return only what was paid, same 7-day / 20% rule from the first payment | RULE-011 |
| A4  | Buying after the last installment date allows only full payment                             | RULE-006 |

## Open questions

| ID   | Question                                                                          | Blocks                        | Owner                                  |
| ---- | --------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------- |
| OQ-1 | Year-1 targets: paying students per term, free-preview → purchase conversion      | BR-001 measure (not blocking) | Owner                                  |
| OQ-2 | Bunny Stream prices (region tier) to verify before S4 implementation              | ADR-009 cost estimate         | Claude (verify), owner (approve spend) |
| OQ-3 | When the Saudi freelance license / legal entity will exist                        | FR-073 going live             | Owner                                  |
| OQ-4 | Retention periods for receipts and financial records confirmed with an accountant | DOMAIN_MODEL §5               | Owner                                  |
| OQ-5 | Google OAuth client for sign-in                                                   | FR-004 test (G-1)             | Owner                                  |
| OQ-6 | Ghaymah data-center region (latency to Saudi Arabia)                              | R-1                           | Claude (ask Ghaymah before S11)        |
| OQ-7 | Legal review of terms, privacy and refund pages                                   | FR-131 text                   | Owner                                  |
