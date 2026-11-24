# 2026-11-24 · Google Antigravity · Phase 1: Production Hardening & Gateway Integration

**Requirements:** Phase 1 (Production Hardening & Go-Live Essentials), FR-073 (Moyasar), ADR-012 (Payments), High-concurrency Database Pooling, Video Watermarking & Anti-Piracy.

## What Was Done

1. **Payment Gateways: Moyasar Integration & Hosted Invoices (mada / Apple Pay / Cards)**
   - `backend/integrations/payments/moyasar.ts`:
     - Added `createMoyasarInvoice` for hosted payment sessions supporting mada, Visa, Mastercard, and Apple Pay.
     - Updated `moyasarWebhookSchema` to support passthrough metadata and flexible ID types.
   - `backend/modules/commerce/service/gateway.service.ts`:
     - Added `startMoyasarPayment` to initiate checkout sessions for open dues.
     - Added `moyasarAvailable` export.
   - `backend/modules/commerce/controller/commerce.controller.ts`:
     - Exported `payWithMoyasar` server action.
   - `backend/modules/commerce/controller/commerce.queries.ts`:
     - Exported `loadMoyasarAvailable` query.
   - `frontend/src/app/[locale]/app/checkout/[productId]/page.tsx`:
     - Passed `moyasarEnabled` to `CheckoutClient`.
   - `frontend/src/components/commerce/CheckoutClient.tsx`:
     - Added Moyasar option to payment method selector alongside Paymob and Bank Transfer.
     - Implemented `handleMoyasar` for seamless invoice redirection and automatic enrollment.

2. **Database Hardening: Configurable Connection Pooling for 1000+ Concurrency**
   - `backend/db/client.ts`:
     - Replaced hardcoded `max: 10` with configurable environment variables:
       - `DATABASE_POOL_MAX` (defaults to 30 in production, 15 in development).
       - `DATABASE_IDLE_TIMEOUT` (defaults to 20 seconds).
       - `DATABASE_CONNECT_TIMEOUT` (defaults to 10 seconds).
     - Prevents connection exhaustion when hundreds or thousands of students access the platform concurrently.

3. **Environment & Configuration Documentation**
   - `.env.example`:
     - Documented `MOYASAR_SECRET_KEY`, `DATABASE_POOL_MAX`, `DATABASE_IDLE_TIMEOUT`, and `DATABASE_CONNECT_TIMEOUT`.

4. **Security & Anti-Piracy Verification**
   - Verified `ProtectedVideo.tsx`:
     - Dynamic moving watermark with student email and ID jumping positions every 6 seconds.
     - Fullscreen applied to outer container to keep watermark visible in fullscreen mode.
     - Right-click and picture-in-picture disabled.

## Quality Checks & Results

- `pnpm format:check`: Passed (All matched files use Prettier style).
- `pnpm exec tsc --noEmit`: Passed with 0 errors.
- `pnpm exec eslint ...`: Passed with 0 errors.
- `pnpm test`: Passed (101/101 unit tests passed across 11 test files).
