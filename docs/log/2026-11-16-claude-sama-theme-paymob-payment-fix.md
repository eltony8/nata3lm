# 2026-11-16 · Claude · Sama theme, payment confirmation fix, Paymob

**What**

1. **Sama theme** (default now): Baims-style white pages with a navy hero, sidebar and footer, subject search first. Real subject cards (teacher, university, price, installments). New student home. Hard-coded purple replaced by tokens. Dates and digits are Gregorian/Latin everywhere.
2. **Payment confirmation bug**: approval threw "teacher shares exceed 100%" when a subject's teachers summed over 100%. Fixed in three places: approval scales shares down (`fitShares`), the admin can't save shares over 100% (`shares_over_100`), and the admin screen confirms in the page and shows real messages. Checkout creates the order first (a 100% coupon needs no receipt).
3. **Uploads through the app**: `PUT /api/uploads/<id>` (owner, type, exact size). `UPLOAD_DIRECT=true` restores direct-to-bucket.
4. **Paymob** (optional): hosted checkout for the next installment; webhook `/api/webhooks/paymob` verified with HMAC-SHA512, idempotent, amount and currency must match. Enabled only when `PAYMOB_*` is set. Setup in `docs/DEPLOY.md`.

**Checks**: tsc ok · lint 0 errors · format ok · vitest 210/210 · no migration diff · build ok · E2E 138 passed, 2 skipped.

**Not verified**: the Paymob request/response shape follows Paymob's public docs but was not run against a real Paymob account (no keys). Test with Paymob's test keys before enabling in production. Server deployment (Ghaymah) is still on hold by the owner.
