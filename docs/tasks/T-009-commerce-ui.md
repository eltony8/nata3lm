# T-009: Commerce UI (prices, checkout, bank transfer, codes, payments inbox, products, settings)

> **للمالك:** دي شاشات البيع: الأسعار في صفحة المادة، وصفحة الدفع، ورفع إيصال التحويل، وكود التفعيل، و«مدفوعاتي». وللأدمن: مراجعة الإيصالات، والمنتجات والأسعار ومواعيد الأقساط، وأكواد التفعيل، والتفعيل اليدوي، والإعدادات (بيانات الحساب البنكي).

|              |                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Assigned to  | Google Antigravity                                                                                                             |
| Branch       | `agent/t-009-commerce-ui` from `origin/main` **after the S5 PR (`sprint/s5-commerce`) is merged**                              |
| Requirements | FR-027 (prices), FR-060–FR-066, FR-074, FR-107 (bank details), RULE-004–006, RULE-022, US-003, US-004 (AC-006, AC-009, AC-010) |
| Reviewer     | Claude                                                                                                                         |

## Backend you build on (don't change it)

- **Loaders** `src/server/loaders/commerce.ts`: `loadCourseProducts(courseId)` (cached), `loadQuote(productId, plan)` (server-authoritative price + schedule), `loadProduct`, `loadBankDetails`, `loadMyOrders(user)`, `loadPaymentsInbox(user, status)`, `loadReceiptUrl(user, paymentId)`, `loadAdminProducts`, `loadCodeBatches`, `loadSettings`.
- **Actions** `src/server/actions/commerce.ts`: `startCheckout(productId, plan)`, `payByBankTransfer(orderId, receiptFileId)`, `redeemActivationCode(code)`, `saveProductAction`, `approvePaymentAction`, `rejectPaymentAction(paymentId, reason)`, `manualActivateAction({ userId, productId, reason })`, `generateCodesAction({ productId, count, expiresAt?, note? })` (returns the plain codes **once**), `saveSettingAction(key, value)`.
- Uploads: `startUpload({ purpose: "receipt", … })` → PUT → `finishUpload` (from `src/server/actions/lessons.ts`).
- Money is **halalas**: display with `formatSar(amount, locale)` from `src/lib/money.ts`. Never compute a price in the UI except for preview with the same `src/lib/money.ts` functions; the server recomputes.
- Errors: `commerce.<code>` (see `src/server/services/commerce-errors.ts`), `upload.<code>`, `forbidden`, `invalid`.

## Screens

**Public / student**

- Course landing (T-003): a **price box** listing products (`loadCourseProducts`): price, old price struck through, "أو 3 أقساط" when `installmentsAllowed`, buy button → `/app/checkout/[productId]` (sign-in required).
- `/app/checkout/[productId]`: plan toggle (full / installments when available), the server quote (subtotal, total) and the **installment schedule** (amount + date per row; first due now), "Continue" → `startCheckout` → payment step: bank details from settings (copy buttons for IBAN), upload receipt (image/PDF ≤ 5 MB, progress, preview), submit → `payByBankTransfer` → "under review" screen. Also a link "عندك كود تفعيل؟" → redeem.
- `/app/redeem`: code input (accepts dashes/spaces/lowercase), success → link to the course; errors `code_invalid`, `code_used`, `code_expired`, `rate_limited`, `already_enrolled`.
- `/app/payments`: orders with status chips, dues table (seq, amount, date, status), payments with reject reasons, "pay next installment" (upload receipt again → `payByBankTransfer`), view own receipt (`loadReceiptUrl`).

**Admin** (inside AppShell; nav items by capability `commerce.manage`, `settings.manage`)

- `/admin/payments`: tabs pending / approved / rejected; row: student, product, plan + installment #, amount, date; receipt viewer (image inline or PDF in a new tab via signed URL); Approve / Reject (reason required, dialog).
- `/admin/products`: list + form (type, titles, price & old price in SAR → convert to halalas, courses multi-select (one for term/lifetime/lesson, 2+ for bundle), lesson select for `lesson`, installments toggle + 2–3 dates, active). Show validation errors from `fields`.
- `/admin/codes`: batches list (product, count, redeemed, date) + "Generate" (product, count ≤ 1000, expiry, note) → show codes once with **Download CSV** (client-side Blob) and a warning that they won't be shown again.
- `/admin/activate`: find a user (email) + product + reason → `manualActivateAction`.
- `/admin/settings` (`settings.manage`): bank details (bank name AR/EN, account name, Saudi IBAN), grace days, term grace, refund window and %, device limit, referral %, attribution days.

## Dictionaries

`checkout.*`, `payments.*`, `redeem.*`, `admin.payments.*`, `admin.products.*`, `admin.codes.*`, `admin.settings.*`, `errors.commerce.*`, `errors.upload.*`. Egyptian Arabic, plain verbs ("ادفع", "ارفع الإيصال", "فعّل الكود").

## Tests (E2E `tests/e2e/commerce.spec.ts`)

Seed: extend `scripts/seed-demo.mts`? **No** — add `scripts/seed-demo-commerce.mts` (allowed) creating products for the demo courses (term with 3 future installment dates, lifetime, bundle) and bank details; add `pnpm db:seed:demo-commerce` and run it in CI after the demo seed.

1. Signed-out visitor sees prices on `/ar/courses/demo-data-structures`; buy → sign-in → back to checkout.
2. Student chooses installments, sees 3 rows summing to the price, uploads a PNG receipt → "under review".
3. Admin rejects with a reason → student sees it and re-uploads → admin approves → the paid lesson opens in the player.
4. Admin generates 2 codes, CSV downloads; another student redeems one → course access; reusing it shows "used".
5. Admin manual activation for a third student.
6. Settings: admin saves bank details; checkout shows them. Invalid IBAN shows an error.
7. 375 px no horizontal scroll; no console errors.

## Do not touch

`src/server/**`, migrations, `src/lib/money.ts`, `package.json` dependencies.

## Definition of done

All checks + screenshots (checkout installments mobile, payments inbox desktop). Log file in `docs/log/`. PR `T-009: commerce UI`. Don't merge.
