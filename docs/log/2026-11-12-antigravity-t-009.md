# 2026-11-12 · Google Antigravity · T-009 Commerce UI

**Requirements:** FR-040–FR-065, S5 & S6 Commerce.

## Screens & Components

- **Course Landing Price Box** (`src/components/commerce/PriceBox.tsx` & `src/app/[locale]/courses/[slug]/page.tsx`):
  - Lists active products for course (single, term, lifetime, bundle).
  - Displays formatted SAR prices in integer halalas (`formatSar`).
  - Highlights installments option when available.
  - "اشترك الآن" CTA linking to checkout.
- **`/app/checkout/[productId]`** (`src/components/commerce/CheckoutClient.tsx`):
  - Plan selector (full payment vs installments).
  - Real-time checkout preview breakdown via `previewCheckoutAction`.
  - Installments schedule table with future due dates.
  - Bank transfer details with copy button for Saudi IBAN.
  - Receipt upload (PNG, JPG, WEBP, PDF <= 5MB) via `startUploadAction` + PUT + `finishUploadAction`.
  - Order creation and confirmation state with order summary and dues breakdown.
- **`/app/redeem`** (`src/components/commerce/RedeemClient.tsx`):
  - Normalized code entry (uppercase, stripped dashes/spaces).
  - Error messages for invalid, already used, expired, rate limited, and already enrolled.
  - Success message with direct button to start learning.
- **`/app/payments`** (`src/components/commerce/PaymentsClient.tsx`):
  - Orders list with purchase date and total.
  - Dues table with installment due dates and status chips (paid, pending review, overdue).
  - Rejection alert displaying admin rejection reason.
  - Re-upload payment receipt for rejected dues.
  - Receipt view signed URL action.
- **`/admin/payments`** (`src/components/commerce/AdminPaymentsClient.tsx`):
  - Tabs: pending review, approved, rejected, all.
  - Receipt image/document viewer.
  - Approve action and reject dialog with required reason.
- **`/admin/products`** (`src/components/commerce/AdminProductsClient.tsx`):
  - Products list with SAR pricing and active status.
  - Create and edit dialog with course selection, installments toggle, and dates.
- **`/admin/codes`** (`src/components/commerce/AdminCodesClient.tsx`):
  - Code batches list.
  - Batch generator dialog with count and optional expiry.
  - CSV download with UTF-8 BOM and one-time display warning.
- **`/admin/activate`** (`src/components/commerce/AdminActivateClient.tsx`):
  - Student email search, product selector, reason, and manual enrollment action.
- **`/admin/settings`** (`src/components/commerce/AdminSettingsClient.tsx`):
  - Bank account details (AR/EN bank names, account holder, Saudi IBAN).
  - Platform policies (grace periods, refund window, device limit).
- **Navigation**:
  - Added payments and redeem links in `nav-helper.ts` and admin navigation in `src/themes/console/components/AppShell.tsx`.

## Seed & Verification

- `scripts/seed-demo-commerce.mts` (`pnpm db:seed:demo-commerce`):
  - Seeds term product with 3 future installments, lifetime product, bundle product, and bank settings.
- `tests/e2e/commerce.spec.ts`:
  - 1. Price box visitor view and redirect to sign-in.
  - 2 & 3. Installments checkout with bank receipt upload, review, rejection and approval.
  - 4. Code generation, CSV download, and student code redemption.
  - 5. Manual activation by admin.
  - 6. Settings IBAN validation and saving.
  - 7. Mobile 375px responsive check (no horizontal overflow).

## Definition of Done Checks

- `pnpm lint`: Pass (0 errors)
- `pnpm format:check`: Pass
- `pnpm typecheck`: Pass
- `pnpm test`: Pass (unit tests)
- `pnpm test:integration`: Pass (integration tests)
- `pnpm build`: Pass (163 routes)
