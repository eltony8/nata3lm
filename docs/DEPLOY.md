# Deploy and launch (S11)

> **للمالك:** خطوات رفع المنصة على غيمة يوم الإطلاق، وقائمة اللي لازم يتعمل قبلها. مفيش حاجة هتترفع غير لما تقول (القرار: غيمة عند الإطلاق بس).

## What runs

| Piece    | Image / service                                  | Notes                                                                          |
| -------- | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| App      | `docker build --target app` (Next.js standalone) | Port 3000, health check `GET /api/health` (200 / 503)                          |
| Worker   | `docker build --target worker`                   | Runs `pnpm db:migrate`, then pg-boss jobs (installments, exams, notifications) |
| Postgres | Ghaymah managed Postgres 17                      | Daily managed backups + weekly `pnpm db:backup` to our bucket                  |
| Files    | Ghaymah S3 bucket                                | Receipts, attachments, submissions, backups (`backups/`)                       |
| Video    | Bunny Stream                                     | Paid lessons; YouTube/Drive for free ones                                      |
| Email    | Resend                                           | Without a key, emails stay in `email_outbox`                                   |

## Environment variables

Set the same values on the app and the worker. Secrets go in Ghaymah secrets, never in the image.

| Variable                                                                  | Required                | What                                                                      |
| ------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`                                                            | yes                     | Postgres URL                                                              |
| `BETTER_AUTH_URL`                                                         | yes                     | Public site URL, e.g. `https://nata3lm.com` (also used in email links)    |
| `BETTER_AUTH_SECRET`                                                      | yes                     | 32+ random bytes: `openssl rand -base64 32`                               |
| `SUPER_ADMIN_EMAILS`                                                      | yes                     | Owner email(s), comma-separated                                           |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | yes                     | Bucket                                                                    |
| `RESEND_API_KEY`, `EMAIL_FROM`                                            | yes                     | Email (verify the sending domain in Resend first)                         |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                | optional                | Google sign-in; redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google` |
| `BUNNY_LIBRARY_ID`, `BUNNY_TOKEN_KEY`                                     | optional                | Paid video                                                                |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`                  | optional                | Web push: `pnpm dlx web-push generate-vapid-keys`                         |
| `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`                       | optional                | Card payments (test keys until the legal entity exists)                   |
| `GIT_SHA`                                                                 | optional                | Build arg, shown by `/api/health`                                         |
| `FORCE_THEME`, `AUTH_RATE_LIMIT_MAX`                                      | **never** in production | Local testing only                                                        |

## First deploy (launch day)

1. Create the Postgres database and the bucket on Ghaymah; put the secrets in.
2. Build and push both images (`GIT_SHA=$(git rev-parse --short HEAD)`).
3. Start the **worker** first (it migrates), then the **app** with a persistent public URL.
4. `pnpm db:seed` once against production (universities, tracks); never `db:seed:demo`.
5. Sign up with the owner email → becomes super admin. Set bank details and policies in `/admin/settings`.
6. Moyasar dashboard: webhook URL `<site>/api/webhooks/moyasar` with the secret.
7. Point the domain, check HTTPS, then run the launch checklist below.

## Launch checklist

- [ ] `GET /api/health` returns 200 through the public URL.
- [ ] Sign up, verify email (real inbox), reset password, Google sign-in.
- [ ] A third device is refused for a student (2-device limit).
- [ ] Buy with bank transfer → approve in `/admin/payments` → access + notification + email.
- [ ] Activation code redeem; coupon; referral link; marketer link `/r/<code>`.
- [ ] Installment plan: reminder email arrives (set a due date 1 day ahead on a test order).
- [ ] Timed exam auto-submits when the time is up (worker running).
- [ ] Attachments: view-only PDF shows the watermark; download refused.
- [ ] Web push arrives on Android Chrome and desktop.
- [ ] Response headers include `X-Frame-Options: DENY`, `Strict-Transport-Security`.
- [ ] `pnpm db:backup` uploads to `backups/`; a restore into a scratch database works.
- [ ] Lighthouse mobile ≥ 90 on home, course and lesson pages; axe shows no serious issues.
- [ ] k6: `pnpm test:load:pages` against production with `BASE_URL` (p95 < 500 ms).
- [ ] Terms, privacy and refund pages reviewed by the owner.
- [ ] Demo/test data absent (no `demo-*` courses, no `e2e` users).

## Backups and restore

- Ghaymah managed backups: daily (check retention in the dashboard).
- Ours: `pnpm db:backup --keep 12` weekly (worker host cron or a scheduled job).
- Restore: download the `.dump`, then `pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" file.dump`.

## Paymob (card payments, optional)

Bank transfer stays the default. When the four Paymob variables are set (see `.env.example`), checkout and
"My payments" also offer **card (Paymob)**: mada, Visa, Mastercard, Apple Pay, depending on the integration ids.

1. In the Paymob dashboard (KSA account), create the payment integrations in **SAR** and copy their ids into
   `PAYMOB_INTEGRATION_IDS` (comma-separated).
2. Copy the secret key, public key and HMAC secret into `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`.
3. Set the transaction processed callback to `https://<site>/api/webhooks/paymob` (the app also sends it with every
   payment as `notification_url`).
4. Test with Paymob's test keys and test cards first: pay one subject, check it shows "approved" in
   `/admin/payments?status=approved` and the student can open the lessons.

Only the webhook approves a payment, after checking the HMAC (SHA-512 over the documented fields), that the
transaction succeeded and isn't pending/refunded/voided, and that the amount and currency match the installment
exactly. A repeated callback is ignored (same Paymob transaction id). The page Paymob redirects back to is only
informational.

## Video protection (anti-piracy)

In the app (on by default, admin page `/admin/site` → "حماية الفيديوهات"):

- Bunny embeds are token-signed and expire after 10 minutes; a copied link stops working.
- A moving watermark (student email + short id) over every video; it stays visible in fullscreen because fullscreen is applied to our container, not the iframe.
- No right-click menu or picture-in-picture on the player; 2-device limit per student account.
- Optional: "paid lessons play protected video only": YouTube/Drive links are never sent to students for paid lessons.

In the Bunny Stream dashboard (once, when the library is created):

1. **Security → Embed view token authentication:** on, using the same key as `BUNNY_TOKEN_KEY`.
2. **Security → Allowed referrers:** your domain only (e.g. `nata3lm.com`, `www.nata3lm.com`).
3. **Security → Block direct URL file access:** on.
4. **MediaCage DRM (Basic):** on. It stops most download tools and browser extensions.
5. **Player → disable the download button** (and "Share").

Upload paid lessons to Bunny only. YouTube/Drive are fine for free previews.

## Ghaymah: exact steps (prepared 2026-11-15)

Everything is ready in the repo; creating the paid resources needs the owner's approval in the Claude Code session (the database and app are billed to the card on file, about $5–10/month at this size).

1. **Database:** managed PostgreSQL 17, name `nata3lm-db`, database `nata3lm`. Copy its DSN.
2. **Bucket:** `nata3lm-files` (Ghaymah limit: up to 1 GB per bucket; make a second one for backups later). Keep the access key/secret.
3. **Secrets:** `DATABASE_URL` (the DSN), `BETTER_AUTH_SECRET` (`openssl rand -base64 32`), `S3_SECRET_KEY`.
4. **App** (`deploy_from_source`, strategy `dockerfile`, port `8080`, health path `/api/health`, 1 vCPU / 1 GB):
   env `BETTER_AUTH_URL=<the app's public URL>`, `SUPER_ADMIN_EMAILS=<owner email>`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `AUTH_REQUIRE_EMAIL_VERIFICATION=false` (until Resend is set), plus Bunny/VAPID/Moyasar when ready. The default image stage runs `pnpm db:migrate` and then the site.
   Exclude from the upload: `node_modules`, `.next`, `test-results*`, `.env*`, `docs/screenshots`.
5. **Worker:** a second app from the same source and env with start command `pnpm worker` (installments, exam auto-submit, notifications).
6. Once: `pnpm db:seed` against the production DSN (universities, tracks). Never the demo seeds.
7. Sign up with the owner email → super admin. Then `/admin/site` (WhatsApp, links), `/admin/settings` (bank details), `/admin/loyalty`, and the Bunny dashboard settings above.
