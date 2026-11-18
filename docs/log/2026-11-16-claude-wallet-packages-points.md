# 2026-11-16 · Claude · Student wallet, teacher packages, points at checkout

Owner request (Arabic, summarised): remove the duplicated header at checkout; always show the card
(Paymob) option; every student gets a wallet they can top up and pay with; each subject has its own
price or a student buys a teacher's package; keep only the official subjects; let students spend
loyalty points for a discount, but only above a minimum the admin sets.

## What changed

- **Duplicate header**: checkout, payments and redeem pages wrapped `AppShell` again inside the `/app`
  layout. Removed the inner wrapper.
- **Wallet** (`wallet_topups`, migration `0009_wallet`): the balance is the existing credit balance
  (`CREDIT_KINDS` in `ledger.service.ts`), so referral credit and redeemed points are in it too.
  Top-up by bank transfer (receipt, admin approves), by card (Paymob; only the HMAC-verified webhook
  adds the money, amount and currency must match, idempotent per transaction id) or by the super
  admin by hand. Limits are the `wallet` setting (`minTopup`/`maxTopup`, halalas).
  Pages: `/app/wallet`, `/admin/topups`. Paymob references are now `<order>:<due>` or `topup:<id>`.
- **Checkout**: "pay from my wallet" checkbox (`useCredit`, shown in the summary), points panel (the
  existing `loyalty.minRedeem` is the admin threshold; below it the student sees how many points are
  missing), card option always visible (disabled with "soon" until Paymob keys are set), same in
  "مدفوعاتي".
- **Per-subject prices / packages**: every subject already has its own `term`/`lifetime` product
  (Admin → Products). New: a teacher proposes a package of two or more of _their own_ subjects at
  `/teach/packages`; it is saved as an inactive `bundle` product and the admin turns it on. Active
  bundles already show on each included course page.
- **Dev data**: `scripts/clean-test-courses.sql` removed 217 leftover E2E subjects from the dev DB
  (only the three demo subjects remain). Dev database only.

## Checks

tsc ✓ · eslint 0 errors ✓ · prettier ✓ · `db:generate` no diff ✓ · vitest 218/219 (the one failure,
the engagement notifications test, is the known flaky one and passes alone: 12/12) · `pnpm build` ✓.
New: `tests/integration/wallet.test.ts` (9 tests).

## Not verified

- Paymob with real keys (card top-up and card checkout) and the Playwright suite after these
  changes were not run; the new pages were only checked to respond on the production build.
- Deployment is deferred until the owner says "ارفع".
