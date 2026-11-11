# 2026-11-11 · Claude (Opus 5.5) · S5 backend: products, checkout, bank transfer, codes, manual activation

**Requirements:** FR-060–FR-066, FR-074, FR-107 (settings), RULE-004, RULE-005, RULE-006, RULE-017, RULE-022, INV-1, INV-5, INV-7.

**What**

- `src/lib/money.ts` (pure, shared): `applyBps` (half-up), `priceBreakdown` (coupon → larger of referral/marketer → credit), `installmentSchedule` (RULE-006: split over remaining dates, first share due now, remainder on the first), `splitPayment` (RULE-008/009, used by the ledger in S6), `formatSar`.
- Tables (migration `0004`): `products`, `product_items`, `installment_dates`, `orders` (amount snapshot), `installment_dues`, `payments`, `activation_code_batches`, `activation_codes`; `enrollments.lesson_id` for single-lesson products, unique active index now on (user, course, coalesce(lesson, zero uuid)).
- Services: `settings` (typed, validated, defaults, super admin only), `products` (validation per type, term needs course term end, installment dates), `enrollments` (grant/extend, unlock, ownership check), `orders` (server quote, idempotent checkout, due schedule, bank transfer with receipt ownership, approve/reject, manual activation, student orders, admin inbox), `activation-codes` (hashed, Crockford alphabet, race-safe single use, expiry, failure rate limit), `receipts` (signed receipt URL for admins/owner, audited).
- Lesson access now respects single-lesson enrollments (outline and prev/next locks too).
- Device limit reads the `device_limit` setting.

**Checks:** lint ✓ format ✓ typecheck ✓ unit ✓ (38) integration ✓ (49, incl. parallel code redemption) build ✓ e2e ✓ (58)

**Bug found by tests:** "already owns" ignored end dates, so a term student couldn't upgrade to lifetime; fixed to compare access end dates.

**Next (S6):** coupons, referral credit, marketer codes and attribution, ledger entries on approval, refunds, payouts, installment reminders/locks job (pg-boss worker), Moyasar test provider.
