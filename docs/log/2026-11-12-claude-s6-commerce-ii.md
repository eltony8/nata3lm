# 2026-11-12 · Claude (Opus 5.5) · S6 backend: discounts, ledger, refunds, installments job, worker, Moyasar

**Requirements:** FR-067–FR-073, RULE-007–RULE-011, INV-3, INV-4, INV-6.

**What**

- Tables (migration `0005`): coupons, coupon_redemptions, referral_codes, marketer_codes, attributions, ledger_entries (append-only), payouts, refund_requests, lesson_progress.
- Checkout: coupon (row-locked, race-safe), referral (first purchase, not your own), marketer (typed code or 30-day attribution, cookie from `/<locale>/r/<code>`), platform credit; an unpaid order is replaced (credit returned); a zero total is paid at once.
- Ledger on every approved payment: marketer commission on the amount paid, teacher shares on the net (split evenly across a bundle's courses), referral credit for the referrer; refunds add reversing entries; payouts can't exceed the balance (advisory lock per beneficiary).
- Refunds: eligibility (window from the first payment, consumption from lesson progress), request, super-admin decision revoking access and reversing the ledger.
- Installments job: reminders at −3 and −1 days (claimed first, so a parallel run can't send twice), due on the date, overdue + lock after grace, idempotent; term expiry job; admin unlock / extend / waive.
- Worker: `pnpm worker` (pg-boss, Asia/Riyadh schedules).
- Moyasar webhook: secret check, idempotent by provider id, exact amount/currency/due check, then the normal approval path.

**Checks:** unit ✓ (38) integration ✓ (61, real Postgres: coupon race, referral credit, marketer commission, credit return, payouts, job idempotency, lock/unlock, expiry, refunds, webhook) · lint/format ✓ on my files. Full build/E2E pending Antigravity's T-006 (its Console theme had a type error in progress).
