# Build "Nata3lm" (نتعلم): a complete, production-grade EdTech platform, from zero

You are a senior full-stack engineering team (architect, backend, frontend, QA, security). Build the **complete** platform described below, end to end, and deliver it as **one zip file** containing a git repository that runs locally with a few commands. Another senior engineer will review every line, run every test, and continue the work, so:

- **No fake implementations.** No hard-coded data where the spec says database. No `TODO` in place of a feature. No buttons that do nothing. If you can't finish something, leave it out and list it in `REPORT.md` → "Not done". A smaller, real, tested platform is worth more than a large fake one.
- **Never claim a check passed unless you ran it.** Paste the real command output in `REPORT.md`.
- Follow the stack, rules, names and structure in this document **exactly**. They exist so your work can be merged with an existing codebase that uses the same conventions.

---

## 0. Deliverable

A zip named `nata3lm-platform.zip` containing:

```
nata3lm-platform/
  .git/                      full history, one commit per phase (see §14), clear English commit messages
  README.md                  Arabic + English: what it is, requirements, how to run, how to test, how to seed, default accounts
  REPORT.md                  what's done, what's not, test output (pasted), known issues, decisions you took and why
  AGENTS.md                  rules for future AI agents (copy §3 and §4 of this prompt, adapted)
  .env.example               every variable, with comments; NO real secrets
  docker-compose.dev.yml     Postgres 17 + SeaweedFS (S3 API)
  package.json  pnpm-lock.yaml  tsconfig.json  next.config.ts  eslint.config.mjs  .prettierrc.json
  drizzle.config.ts  vitest.config.mts  playwright.config.ts
  .github/workflows/ci.yml
  docs/                      requirements copy (this prompt), architecture notes, diagrams (Mermaid)
  scripts/                   seed, seed-demo, grant-role, load-fixtures
  src/                       app code (structure in §5)
  tests/unit  tests/integration  tests/e2e  tests/load
```

Do **not** include `node_modules`, `.next`, `.env.local`, test reports or build output in the zip.

It must work like this on a clean machine (Node 24, pnpm 9, Docker):

```bash
cp .env.example .env.local
pnpm install
pnpm db:up            # docker compose up postgres + s3
pnpm db:migrate
pnpm db:seed          # universities, branches, tracks, settings
pnpm db:seed:demo     # demo teacher, courses, lessons with content, products, coupons
pnpm dev              # http://localhost:3000 → redirects to /ar
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm test:integration && pnpm build && pnpm test:e2e
```

---

## 1. Product

**Nata3lm** is a learning platform for **Saudi students**:

- **University students** (starting with Computer Science/IT), organized by **university → branch (campus) → subject**, following each university's lecture order.
- **High-school students** preparing for **Qudurat** and **Tahsili**.

Every lesson combines **video** + an **interactive written explanation** (rich blocks, code, math, self-checks, interactive widgets) + **exam-style practice**. Explanations are in **Egyptian Arabic**; technical terms stay in English; exam questions are in **English** with an Arabic meaning and an Arabic explanation.

The owner (**Super Admin**) runs the platform with teachers and assistants he adds (it is **not** an open marketplace). Teachers earn a **revenue share**; marketers earn a **commission** through personal codes. Payment at launch is **manual** (bank transfer with receipt upload, activation codes, admin manual activation); an online gateway (**Moyasar**) is built behind an interface and runs in **test mode** only.

Scale: < 500 students in year 1. Budget: < USD 100/month. Market: Saudi Arabia, currency **SAR**.

UI languages: **Arabic (default, RTL)** and **English (LTR)**, from day one.

---

## 2. Stack (fixed: use exactly these; no other frameworks)

| Concern       | Choice                                                                                                                                                                                                                                                                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime       | Node 24, **pnpm 9** (never npm/yarn)                                                                                                                                                                                                                                                                                                                                       |
| Framework     | **Next.js 16** (App Router), **Cache Components on** (`cacheComponents: true`, `partialPrefetching: true`), `output: "standalone"`. Middleware is called **`proxy.ts`** in Next 16. Read `node_modules/next/dist/docs/` before writing Next code: APIs changed (`use cache`, `cacheTag`, `cacheLife`, `updateTag`, `next/root-params`, `PageProps`/`LayoutProps` helpers). |
| UI            | React 19, TypeScript **strict**, **Tailwind CSS v4** (CSS-first `@theme`), no UI kit. `next/font/google`: **Alexandria** (display) + **Tajawal** (body), Arabic + Latin subsets.                                                                                                                                                                                           |
| DB            | **PostgreSQL 17** + **Drizzle ORM** + drizzle-kit migrations (committed SQL)                                                                                                                                                                                                                                                                                               |
| Validation    | **zod** v4 at every boundary                                                                                                                                                                                                                                                                                                                                               |
| Auth          | **Better Auth 1.x** (email + password with required email verification, password reset, optional Google), Drizzle adapter with **plural table names** (`usePlural: true`), `nextCookies()` plugin                                                                                                                                                                          |
| Files         | S3 API via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`; local **SeaweedFS** (`chrislusf/seaweedfs:3.80`, `server -dir=/data -s3 -s3.port=8333`)                                                                                                                                                                                                                 |
| PDF watermark | `pdf-lib`                                                                                                                                                                                                                                                                                                                                                                  |
| Math          | `katex@0.16`                                                                                                                                                                                                                                                                                                                                                               |
| Email         | Resend REST API via `fetch` (no SDK); without `RESEND_API_KEY` emails are only stored in the `email_outbox` table                                                                                                                                                                                                                                                          |
| Jobs          | **pg-boss** in a separate `worker` process (same codebase, `pnpm worker`)                                                                                                                                                                                                                                                                                                  |
| Push          | `web-push` (VAPID) + a service worker (PWA)                                                                                                                                                                                                                                                                                                                                |
| Tests         | **Vitest** (unit + integration against real Postgres + real S3 API), **Playwright** (E2E, projects at 375×812 and 1280×900), **k6** (load + rate-limit scripts)                                                                                                                                                                                                            |
| Lint/format   | ESLint (next core-web-vitals + typescript, strict react-hooks), Prettier + prettier-plugin-tailwindcss, `printWidth: 120`                                                                                                                                                                                                                                                  |

**Not allowed:** next-intl, Prisma, Redux, any component library, Redis, Kubernetes, microservices, any cloud service during development, analytics trackers/cookies, `eval`/`new Function` on the main thread.

---

## 3. Architecture rules (non-negotiable)

1. **Pages never touch the DB.** Read data through `src/server/loaders/*` (thin) which call `src/server/services/*`. Mutations go through **server actions** in `src/server/actions/*` that call services.
2. **Every service function receives the actor and checks permissions itself** with `assertCan(actor, capability)` (`src/server/permissions.ts`). The UI hiding a button is never the only check.
3. **Every state change** to settings, roles, courses, lessons, files, orders, payments, enrollments, ledger, refunds writes an **`audit_log` row in the same transaction**.
4. **Money is integer halalas** (SAR × 100). **Percentages are basis points** (40% = 4000). No floats anywhere in money code. Rounding remainders are assigned explicitly and documented.
5. **Server actions return** `ActionResult<T> = { ok: true, data: T } | { ok: false, error: ActionError, fields?: Record<string,string> }`. The UI maps `error` codes to dictionary messages; it never shows raw server text.
6. **Themes change presentation only** (§9). Pages get components from `loadSlots(theme.id)` and pass typed props. No data fetching or business logic inside `src/themes/**`.
7. **No raw hex colors in components**: only token utilities (`bg-surface`, `text-ink`, `bg-primary`, `text-signal-ink`, `rounded-[var(--radius-card)]` …).
8. **All UI text** comes from `src/i18n/dictionaries/{ar,en}.json` with identical keys (a unit test enforces this).
9. **RTL:** logical properties only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`). Code, math, bit tables and English-only inputs get `dir="ltr"`; English inside Arabic text is wrapped in `<bdi>`.
10. **Request-time data** (session, cookies, search params) is read only inside `<Suspense>` boundaries (Cache Components rule). Public catalog reads are cached with `"use cache"` + `cacheTag("catalog")` + `cacheLife(...)`; every catalog mutation calls `updateTag("catalog")`. User data is never cached on the server.
11. **Exam answers never reach the browser** before submission. Separate query helpers for student-facing question payloads.
12. **Student code runs only in Web Workers** (Pyodide for Python, sql.js for SQL, a JS worker) with a 5 s timeout that terminates the worker.
13. **Secrets** only in env vars; nothing secret in client bundles; webhooks verified by signature; strict CSP header.
14. **Accessibility:** WCAG 2.1 AA, visible focus, real `<button>`/`<a>`, `aria-label` on icon buttons, touch targets ≥ 44 px, text description for every visualization, `prefers-reduced-motion` respected.

---

## 4. Roles and capabilities

Roles (a user can hold several; capabilities are the union): `student`, `teacher`, `marketer`, `assistant_admin`, `super_admin`. Course-level staff roles: `teacher`, `assistant` (table `course_staff`).

```ts
const capabilities = {
  "theme.manage": ["super_admin"],
  "users.view": ["assistant_admin", "super_admin"],
  "users.manage_devices": ["assistant_admin", "super_admin"],
  "users.suspend": ["assistant_admin", "super_admin"], // only super_admin may suspend admins
  "users.manage_roles": ["super_admin"], // can't remove own super_admin
  "catalog.manage": ["assistant_admin", "super_admin"], // universities, branches, tracks
  "courses.create": ["teacher", "assistant_admin", "super_admin"],
  "courses.manage_any": ["assistant_admin", "super_admin"], // edit any course, review, publish, archive, staff
  "courses.set_revenue_share": ["super_admin"],
  "commerce.manage": ["assistant_admin", "super_admin"], // products, coupons, codes, payment approvals, installments
  "money.manage": ["super_admin"], // refunds decisions, payouts, ledger adjustments, revenue reports
  "reports.view": ["assistant_admin", "super_admin"], // non-money reports
  "notifications.broadcast": ["assistant_admin", "super_admin"],
  "settings.manage": ["super_admin"],
};
```

Course `assistant` staff: can grade submissions and answer Q&A for that course; can't edit content; never sees money.

Every sign-up gets `student`. Emails listed in env `SUPER_ADMIN_EMAILS` also get `super_admin`. Provide `pnpm user:grant <email> <role> [--revoke]` (audited, actor `cli`).

---

## 5. Folder structure

```
src/
  app/[locale]/                    root layout lives here (no app/layout.tsx); generateStaticParams → ar, en
    page.tsx                       home
    (public pages)                 universities, universities/[slug], tracks/[slug], courses/[slug], search,
                                   about, faq, terms, privacy, refund-policy, r/[code] (referral/marketer link)
    auth/                          sign-in, sign-up, check-email, forgot-password, reset-password
    learn/[course]/[lesson]/       lesson player
    app/                           student area: dashboard, onboarding, courses, exams, assignments, payments,
                                   redeem, notifications, favorites, history, profile, devices, refer, checkout/[product]
    teach/                         teacher area: courses, course editor, lesson editor, grading, questions, students, earnings
    partner/                       marketer area
    admin/                         users, catalog, courses, reviews, revisions, products, bundles, coupons, codes,
                                   payments, installments, refunds, payouts, reports, notifications, settings, audit, themes
    not-found.tsx  [...rest]/page.tsx
  app/api/auth/[...all]/route.ts   Better Auth handler
  app/api/webhooks/moyasar/route.ts
  app/api/health/route.ts
  proxy.ts                         locale redirect by Accept-Language (Arabic default)
  i18n/                            config.ts (locales, dirOf, negotiateLocale), dictionaries.ts, dictionaries/{ar,en}.json
  themes/                          contracts.ts, registry.ts, resolve.ts, options.ts, bosla/ (manifest, tokens.css, index.ts, components/*)
  components/                      shared, theme-agnostic pieces: lesson/BlockRenderer, quiz/*, viz/*, labs/*, forms/*
  lib/                             pure shared logic: money.ts, installments.ts (schedule math), lesson-body.ts, video.ts, quiz.ts, bidi.tsx
  server/
    db/                            client.ts, schema.ts, migrations/
    auth/                          auth.ts (Better Auth config), session.ts (getCurrentUser, requireUser), emails.ts
    permissions.ts
    services/                      one file per area (users, profiles, catalog-admin, catalog-public, courses, lessons, files,
                                   products, orders, payments, installments, coupons, referrals, marketers, enrollments,
                                   refunds, ledger, assessments, grading, progress, qa, notifications, reports, settings, themes)
    actions/                       server actions ("use server"), result.ts
    loaders/                       request-time and cached read helpers for pages
    integrations/                  storage.ts, email.ts, bunny.ts, push.ts, payments/{provider.ts, manual.ts, bank-transfer.ts, code.ts, moyasar.ts}
    jobs/                          worker.ts + handlers (installments, expiry, notifications, cleanup)
public/
  workers/                         python.js (module worker, Pyodide from jsDelivr), sql.js, javascript.js
  sw.js  manifest.webmanifest  icons
```

---

## 6. Business rules (implement exactly; each needs at least one test)

| ID       | Rule                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RULE-001 | A student account may have at most **2 active sessions (devices)**. A 3rd sign-in is refused with error code `DEVICE_LIMIT`. Users holding any staff role are exempt. Enforce in Better Auth `databaseHooks.session.create.before`.                                                                                                                                                                               |
| RULE-002 | Admins can sign a user out everywhere ("reset devices"). Students can sign out any of their own devices from `/app/devices`.                                                                                                                                                                                                                                                                                      |
| RULE-003 | Every new account gets `student`; emails in `SUPER_ADMIN_EMAILS` also get `super_admin`.                                                                                                                                                                                                                                                                                                                          |
| RULE-004 | A **term subject** gives access until the course's `term_ends_at` **+ 14 days** (setting `term_grace_days`, default 14).                                                                                                                                                                                                                                                                                          |
| RULE-005 | A subject can be bought in **3 installments with fixed due dates set per product** by an admin (`installment_dates` rows, seq 1–3).                                                                                                                                                                                                                                                                               |
| RULE-006 | Buying after one or more installment dates passed: the **full price is split equally over the dates that haven't passed**; the earliest of those shares is due **at purchase**, the others on their dates. Rounding remainder goes on the first share. If no date remains, only full payment is offered.                                                                                                          |
| RULE-007 | If an installment is unpaid **3 days** (setting `installment_grace_days`) after its due date, the **whole enrollment locks** (`status = locked`, `lock_reason`). An approved payment of the overdue installment, or an admin unlock (audited, with reason), reopens it. Reminders go out **3 days and 1 day before** the due date (in-app, email, push). The daily job is **idempotent**.                         |
| RULE-008 | Teacher earnings = teacher's `revenue_share_bps` × **net amount actually paid** for that payment (after coupon, referral discount, credit used, marketer commission, and gateway fee when applicable). Installment plans accrue per approved payment.                                                                                                                                                             |
| RULE-009 | Marketer commission = marketer's `commission_bps` (set per marketer, no default) × amount paid after discounts. Attribution is stored when a visitor opens `/r/<code>` and lasts **30 days**; a code typed at checkout also attributes.                                                                                                                                                                           |
| RULE-010 | Referral: each student has a referral code. A new student using it gets **10%** off their **first** purchase (setting); the referrer gets **10%** of that payment as **platform credit** (ledger, not withdrawable), spendable on future purchases.                                                                                                                                                               |
| RULE-011 | Refund request allowed within **7 days** of the first payment **and** consumption < **20%** of the course (from lesson progress). Admin with `money.manage` approves/rejects with a note. For installments only the amount paid so far is refunded. Approval sets enrollment `refunded`, payments `refunded`, and adds **reversing ledger entries**. Money is returned manually; the admin records the reference. |
| RULE-012 | **Free-preview lessons** are viewable **without signing in**; their checks and saving progress require sign-in.                                                                                                                                                                                                                                                                                                   |
| RULE-013 | Lesson questions (Q&A) are visible to **all students enrolled** in the course; course teachers/assistants can hide a question.                                                                                                                                                                                                                                                                                    |
| RULE-014 | Course lifecycle: `draft → in_review → published → archived → draft`. A course's teacher edits only **drafts**; admins edit at any time. Units/lessons can't be deleted from a published course. Submitting needs ≥ 1 lesson. "Request changes" needs a note. A published course's teacher proposes lesson edits as **revisions** that an admin approves.                                                         |
| RULE-015 | Only a super admin sets or sees revenue shares, commissions, payouts, and revenue reports.                                                                                                                                                                                                                                                                                                                        |
| RULE-016 | A course `teacher` (course_staff) must hold the platform `teacher` role.                                                                                                                                                                                                                                                                                                                                          |
| RULE-017 | Money in halalas, percentages in basis points.                                                                                                                                                                                                                                                                                                                                                                    |
| RULE-018 | Audit log on every sensitive change, same transaction.                                                                                                                                                                                                                                                                                                                                                            |
| RULE-019 | Account deletion erases personal data (name, email → anonymized, profile, sessions, push subs, Q&A authorship → "deleted user"); orders/payments/ledger stay, de-identified.                                                                                                                                                                                                                                      |
| RULE-020 | Only a super admin changes the active theme and its customization.                                                                                                                                                                                                                                                                                                                                                |
| RULE-021 | Course group links must be `https://chat.whatsapp.com/...` or `https://t.me/...`.                                                                                                                                                                                                                                                                                                                                 |
| RULE-022 | Activation codes: single-use, tied to one product, optional expiry, stored **hashed** (SHA-256), shown in plain only once at generation (CSV export). Redemption is race-safe (`UPDATE … WHERE redeemed_by IS NULL`).                                                                                                                                                                                             |
| RULE-023 | Timed exams: server creates an attempt with `deadline_at`; questions are sent **without answers**; answers after the server deadline are rejected; expired attempts are auto-submitted with saved answers; grading happens on the server.                                                                                                                                                                         |

Settings (table `settings`, key → jsonb, editable by super admin): `installment_grace_days` (3), `term_grace_days` (14), `refund_window_days` (7), `refund_max_consumption_bps` (2000), `device_limit` (2), `referral_discount_bps` (1000), `referral_reward_bps` (1000), `attribution_days` (30), `bank_details` ({bankName, accountName, iban} in AR/EN).

---

## 7. Data model (Drizzle, PostgreSQL; table names exactly as written)

Use `uuid` ids (`defaultRandom()`) except Better Auth tables (text ids). Timestamps `with time zone`. Add indexes on every FK and on status columns used in queries.

**Platform:** `settings(key pk, value jsonb, updated_at, updated_by)`, `audit_log(id bigserial, actor_id, action, entity, entity_id, before jsonb, after jsonb, at)`, `email_outbox(id, to, kind, subject, text, html, provider, sent_at, error, created_at)`.

**Identity (Better Auth core, plural):** `users(id text, name, email unique, email_verified, image, locale default 'ar', status active|suspended, created_at, updated_at)`, `sessions(id, expires_at, token unique, ip_address, user_agent, user_id fk cascade, created_at, updated_at)`, `accounts(...)`, `verifications(...)`, `user_roles(user_id, role, granted_by, granted_at, pk(user_id, role))`.

**Reference:** `universities(id, slug unique, name_ar, name_en, active)`, `branches(id, university_id, slug, name_ar, name_en, active, unique(university_id, slug))`, `tracks(id, slug unique, name_ar, name_en, active)`, `student_profiles(user_id pk, stage university|high_school, university_id, branch_id, major, level 1–8, track_id, grade 10–12, updated_at)` (branch must belong to the university; switching stage clears the other fields).

**Catalog:** `courses(id, slug unique, kind university_subject|track_course|general, university_id?, track_id?, title_ar, title_en, summary_ar, summary_en, code, color #RRGGBB, term_label, term_ends_at, group_link, status, created_by, published_at, created_at, updated_at)`, `course_branches(course_id, branch_id)` (no rows = all branches), `course_staff(course_id, user_id, role teacher|assistant, revenue_share_bps, added_at)`, `units(id, course_id, position, title_ar, title_en)`, `lessons(id, unit_id, position, slug unique per course, title_ar, title_en, is_free_preview, estimated_minutes, video jsonb, body jsonb, created_at, updated_at)`, `review_requests(id, course_id, submitted_by, submitted_at, note, decided_by, decided_at, decision approved|changes_requested, decision_note)`, `lesson_revisions(id, lesson_id, author_id, body, video, status in_review|approved|rejected, note, decided_by, decision_note, created_at, decided_at)`.

**Files:** `files(id, bucket_key unique, original_name, mime, size, purpose attachment|image|receipt|submission, owner_id, uploaded bool, created_at)`, `attachments(id, lesson_id, file_id, title_ar, title_en, downloadable, position)`.

**Commerce:**

- `products(id, type term|lifetime|lesson|bundle, title_ar, title_en, price_halalas, old_price_halalas?, installments_allowed, active, created_at)`, `product_items(product_id, course_id?, lesson_id?)`, `installment_dates(product_id, seq 1..3, due_date)`.
- `orders(id, user_id, product_id, plan full|installments, subtotal, coupon_discount, referral_discount, credit_used, total, coupon_id?, referral_code_id?, marketer_code_id?, status pending_payment|partially_paid|paid|cancelled|refunded, created_at)`: **amounts are a snapshot**.
- `installment_dues(id, order_id, seq, amount, due_at, status upcoming|due|overdue|paid|waived, paid_at, reminded_3d_at, reminded_1d_at)`: sum = order total.
- `payments(id, order_id, installment_due_id?, provider bank_transfer|activation_code|manual|moyasar, amount, fee_halalas default 0, status pending_review|approved|rejected|refunded, receipt_file_id?, provider_ref?, reviewed_by, reviewed_at, reject_reason, created_at)`.
- `activation_code_batches(id, product_id, count, created_by, created_at)`, `activation_codes(id, batch_id, product_id, code_hash unique, expires_at, redeemed_by, redeemed_at)`.
- `coupons(id, code unique (uppercase), kind percent|fixed, value, starts_at, ends_at, max_uses, per_user_limit, product_ids jsonb (empty = all), active)`, `coupon_redemptions(coupon_id, user_id, order_id)`.
- `referral_codes(user_id pk, code unique)`, `marketer_codes(id, user_id, code unique, commission_bps, student_discount_bps, active)`, `attributions(id, visitor_key or user_id, marketer_code_id, expires_at)`.
- `enrollments(id, user_id, course_id, source order|code|manual|bundle, order_id?, status active|locked|expired|refunded|revoked, lock_reason, starts_at, ends_at, created_at, updated_at)` with a **partial unique index** (user_id, course_id) where status = 'active'. **This is the only place access is decided.**
- `refund_requests(id, order_id, reason, consumption_bps, status pending|approved|rejected, decided_by, decided_at, note, payout_reference)`.
- `ledger_entries(id, beneficiary_id, kind teacher_share|marketer_commission|referral_credit|credit_spent|refund_reversal|payout|adjustment, amount (signed halalas), order_id?, payment_id?, payout_id?, note, created_at)`: **append-only** (no UPDATE/DELETE in code). Balance = sum.
- `payouts(id, beneficiary_id, amount, method, reference, paid_at, recorded_by)` → creates one negative `payout` ledger entry.

**Assessment:** `assessments(id, course_id, lesson_id?, kind quiz|exam|assignment|lab, title_ar, title_en, time_limit_sec, max_attempts, opens_at, closes_at, pass_bps, show_answers never|after_submit|after_close, published)`, `questions(id, assessment_id, position, type single|multiple|truefalse|order|match|fill, prompt_en, prompt_ar, data jsonb, answer jsonb (server-only), explanation_ar, points)`, `attempts(id, assessment_id, user_id, started_at, deadline_at, submitted_at, question_order jsonb, answers jsonb, score, max_score)`, `submissions(id, assessment_id, user_id, file_id?, text?, submitted_at, score, feedback, graded_by, graded_at)`.

**Engagement:** `lesson_progress(user_id, lesson_id, video_seconds, video_bps, read_bps, check_passed, completed_at, updated_at, pk)`, `favorites(user_id, lesson_id)`, `lesson_threads(id, lesson_id, user_id, body, status open|answered|hidden, created_at)`, `thread_replies(id, thread_id, user_id, body, is_staff, created_at)`, `notifications(id, user_id, type, payload jsonb, read_at, created_at)`, `notification_prefs(user_id, type, email bool, push bool)`, `push_subscriptions(id, user_id, endpoint unique, p256dh, auth, created_at)`.

**Invariants (enforce and test):** INV-1 installment dues sum = order total · INV-2 enrollment active only if fully paid, or every due older than grace is paid, or admin-unlocked · INV-3 ledger append-only · INV-4 teacher shares + marketer commission ≤ payment amount · INV-5 code redeemed once (race-safe) · INV-6 coupon limits checked with a row lock · INV-7 one active enrollment per user/course · INV-8 attempt answers rejected after deadline / attempt limit · INV-9 `questions.answer` never selected for student payloads · INV-10 integer money with explicit rounding.

---

## 8. Functional requirements by module

### 8.1 Accounts

- Sign up (name, email, password 8–128, locale), email verification required (link valid 24 h; resend with 60 s cooldown), sign in (`next` param accepted only if it starts with `/<locale>/`), forgot/reset password (link 1 h; reset signs out all devices), optional Google (button only if env configured), sign out.
- Error codes shown translated: `INVALID_EMAIL_OR_PASSWORD`, `EMAIL_NOT_VERIFIED` (+ resend), `USER_ALREADY_EXISTS`, `PASSWORD_TOO_SHORT`, `INVALID_TOKEN`, `DEVICE_LIMIT`, `ACCOUNT_SUSPENDED`.
- Onboarding: stage → university → branch (filtered) → major → level, or track → grade.
- Devices page; profile page (name, locale); account deletion request (RULE-019).
- Rate limiting in production (Better Auth built-in, stricter on sign-in); env `AUTH_RATE_LIMIT_MAX` raises limits **only** for local load tests.
- Admin users: search, pagination (20), roles chips, status, verified, device count, reset devices, suspend/activate, role editor (super admin only).

### 8.2 Catalog and course management

- Admin catalog: universities/branches/tracks create/edit/deactivate (never delete).
- Teacher: create course (kind + references + titles + slug kebab-case + code + summary + color + term label/end + group link), units and lessons (add, rename, delete when allowed, reorder with up/down buttons, move lessons between units), submit for review with note.
- Admin: review queue (oldest first), approve (publishes, refreshes catalog cache) / request changes (note required), archive/restore, course staff (add by email, teacher/assistant, revenue share % for super admin only).
- Public: universities list with published-course counts; university page with branch filter (`?branch=`; a course shows when it has no branch rows or includes the branch); track page; search by title or code (escape `%`/`_`); course landing (header with course color as accent only, code, term, teachers, summary, outline with free badges and minutes, totals, **price options and checkout button**). No drafts or lesson bodies are ever exposed publicly.

### 8.3 Lessons

- Video per lesson: `{provider: "youtube", videoId}` (11 chars), `{provider: "gdrive", fileId}`, `{provider: "bunny", videoId uuid}` — store ids only. Paste-link parser. Embeds: `youtube-nocookie.com/embed/<id>`, Drive `/preview`, Bunny `https://iframe.mediadelivery.net/embed/<library>/<id>?token=<sha256_hex(tokenKey+videoId+expires)>&expires=<unix>` valid 10 min (env `BUNNY_LIBRARY_ID`, `BUNNY_TOKEN_KEY`; Bunny disabled when empty).
- Lesson body = `{version: 1, blocks: Block[]}` validated by zod on every write: `paragraph` (inline runs: text, bold, italic, code, ltr, href only https or `/ar|/en/…`), `heading` (2|3), `list`, `code` (language enum), `math` (tex, display), `image` (fileId of an uploaded `image` file + alt AR/EN), `callout` (info|tip|warning|exam), `check` (self-check question with answer + explanation), `viz` (name from the widget list in §8.8 + JSON props), `lab` (kind + config), `video`, `html` (rendered only in `<iframe sandbox="allow-scripts" srcDoc>` — never `allow-same-origin`), and one-level containers `tabs`, `steps`. Max 500 blocks, 1 MB.
- Block editor (no editor library): add/move/delete blocks, a form per block type, inline toolbar for bold/italic/code/link, live preview using the same renderer, paste a video link, upload images, unsaved-changes guard.
- **MDX/HTML import**: paste MDX or HTML → convert headings, paragraphs, lists, code fences, `$…$`/`$$…$$` math, images (as placeholders to re-upload) and known components (`<Callout>`, `<Tabs>`, `<Steps>`, `<Question>` → check) into blocks; unknown parts go into an `html` block. Show a preview before saving.
- Attachments: upload (signed PUT with fixed type and size, then confirm that checks the object size), titles AR/EN, downloadable flag; view-only refuses download; every PDF the student opens is **watermarked with the student's email + date** (pdf-lib, diagonal light text on every page; cache the stamped copy per file+viewer); signed GET URLs expire in 10 min; every view/download audited.
- Upload limits: receipt 5 MB (pdf, png, jpeg, webp), submission 20 MB (pdf, png, jpeg, zip, txt, py), attachment 50 MB (pdf, pptx, ppt, png, jpeg, webp, zip), image 5 MB (png, jpeg, webp, svg).
- Player `/learn/[course]/[lesson]`: video, body renderer (KaTeX server-side, code with copy button and `dir="ltr"`, accessible tabs), attachments, Q&A, outline with locks and free badges, prev/next. One access rule: admin → staff → (course published) free preview → active enrollment (status active and `ends_at` null or future). Locked lessons return **titles only** + paywall (sign in / buy). Signed-out viewers of a free preview see checks with "sign in to answer".

### 8.4 Commerce

- Admin products: type, titles, price, old price, items (courses/lesson), installments allowed + 3 fixed dates, active.
- Course landing shows the product options (full price, "or 3 installments", old price struck through).
- Checkout `/app/checkout/[product]`: plan selection, coupon field, referral/marketer code (or stored attribution), credit balance usage, live price breakdown computed by `src/lib/money.ts` and **recomputed on the server** (never trust the client total), installment schedule preview (RULE-006), payment method: bank transfer (show bank details from settings, upload receipt), activation code, Moyasar (test mode only, hidden unless env set).
- Order + dues + payment created in one transaction. Bank transfer → payment `pending_review`. Admin payments inbox: receipt viewer (signed URL), approve (activates/unlocks enrollment, marks due paid, writes ledger entries per RULE-008/009/010, notifies) or reject (reason, notifies; student can upload again).
- Activation codes: batches per product (count ≤ 1000), CSV export once, redemption page `/app/redeem` (rate-limited), creates order + approved payment (amount 0 provider `activation_code`, no ledger shares) + enrollment.
- Manual activation by admin (reason required) → enrollment source `manual`.
- Enrollment `ends_at`: term product → `term_ends_at + term_grace_days`; lifetime → null; lesson product → enrollment scoped by `product_items` lesson (access rule must also allow single-lesson purchases); bundle → one enrollment per course.
- Installments (§6 RULE-005..007) + admin overdue list, extend a due date, waive, unlock (all audited).
- Coupons (percent/fixed, window, max uses, per user, product scope; race-safe), referral codes and credit, marketer codes + `/r/<code>` attribution cookie (httpOnly, 30 days) → stored attribution.
- Refund requests per RULE-011 (student page shows eligibility and why not).
- Ledger + earnings pages: teacher `/teach/earnings` and marketer `/partner` (balance, entries, payouts); super admin payouts (record method + reference).
- Moyasar provider (test mode): create payment, verify webhook signature, idempotent by `provider_ref`, amount check, then the same approval path as manual.

### 8.5 Assessment

- Question types: single, multiple, truefalse, order, match, fill — English prompt, Arabic meaning, Arabic explanation; pure checking/scoring functions in `src/lib/quiz.ts` shared by server grading and client self-checks.
- Quizzes (after lessons), timed exams (RULE-023: window, attempts, deadline, autosave every 15 s, auto-submit by the worker, results per `show_answers`), file assignments (upload before deadline, teacher grading queue with score + feedback, notification), coding labs (Python/JS/SQL in Web Workers, tests defined by the teacher, auto-check, 5 s timeout).

### 8.6 Engagement

- Progress tracking (video % from player events, read % on scroll, check passed), "continue where you left off", course completion %, history, favorites.
- Lesson Q&A (RULE-013) + teacher/assistant inbox of unanswered questions.
- Notifications: in-app bell (unread count, mark read), email, PWA push; per-type preferences; types: lesson_published, installment_reminder, installment_overdue, enrollment_locked, enrollment_unlocked, payment_approved, payment_rejected, assignment_graded, question_answered, exam_opens, refund_decided, broadcast.
- PWA: manifest, icons, service worker (push + offline fallback page), install prompt.

### 8.7 Admin, reports, settings

- Reports (with CSV export): revenue and sales by course/period/method/coupon/marketer (super admin), teacher & marketer earnings (super admin), student progress per course (completion, average scores, most-missed questions), video views and drop-off, **students by university / branch / subject**, overdue installments.
- Broadcast notification (all / course / university).
- Settings screen (§6 settings) — super admin.
- Audit log viewer (filter by actor, entity, action, date).
- Theme Studio (§9).

### 8.8 Interactive widgets (`viz` blocks)

Build these as client components with a shared player (Play/Pause/Step/Reset, `aria-live` status, text description) and pure logic in `src/lib/viz/*` with unit tests: `automaton` (DFA/NFA stepping), `base-converter`, `code-runner` (worker-backed), `data-structures` (array, linked list, stack, queue, BST insert/delete), `diagram` (Mermaid lazy-loaded in the browser), `hash-table` (chaining and linear probing), `kmap` (2–4 variables, grouping), `logic-circuit` (toggle inputs, propagate signals), `logic-gate` (single gate truth), `packet-flow` (OSI/TCP/UDP animation), `parse-tree`, `sort` (bubble, selection, insertion, merge, quick with steps), `truth-table` (from expression), `trace` (step through an authored code trace with variables), `output-predict` (predict output then reveal). Wide SVGs scroll inside a `dir="ltr"` container.

---

## 9. Design system and themes

**Visual identity "Bosla" (default theme):** blueprint and signal. Light cool ground with a subtle drafting grid in heroes, indigo primary, glowing cyan "signal" as the signature (progress paths, current step, lit outputs).

Tokens (CSS variables; Tailwind v4 `@theme` fallbacks; each theme sets them under `[data-theme="<id>"]`, dark under `[data-mode="dark"]` and `[data-mode="system"]` + `prefers-color-scheme`):

| Token                                                              | Light                             | Dark                              |
| ------------------------------------------------------------------ | --------------------------------- | --------------------------------- |
| `--color-bg`                                                       | `#f5f7fb`                         | `#0b1020`                         |
| `--color-surface` / `--color-surface-2`                            | `#ffffff` / `#f2f4f7`             | `#121a2e` / `#18223a`             |
| `--color-ink` / `--color-muted`                                    | `#101828` / `#475467`             | `#e6eaf2` / `#a3adc2`             |
| `--color-line` / `--color-line-strong`                             | `#dce3ee` / `#c7d0dd`             | `#243049` / `#33415f`             |
| `--color-primary` / `--color-primary-ink` / `--color-primary-soft` | `#4338ca` / `#ffffff` / `#eef0fd` | `#818cf8` / `#0b1020` / `#1e2350` |
| `--color-signal` / `--color-signal-ink` / `--color-signal-soft`    | `#22d3ee` / `#0e7490` / `#e6f8fc` | `#22d3ee` / `#67e8f9` / `#0f2f3a` |
| `--color-grid`                                                     | `#eef2f8`                         | `#141d33`                         |
| `--radius-card` / `--radius-control`                               | `14px` / `10px`                   | same                              |

Per-course color: set `style={{"--c": course.color}}` and use `color-mix(in srgb, var(--c) 15%, transparent)` for tints; text stays on token colors (contrast ≥ 4.5:1).

Logo: a compass (circle + needle; lower half of the needle in the signal color). Brand name **نتعلم** / **Nata3lm**.

**Theme system:**

- `src/themes/contracts.ts`: typed slot props. Slots: `Header` (links, alternateHref, signInHref, optional `userSlot` ReactNode streamed in Suspense), `Hero`, `TrackList`, `Footer`, `InfoPage`, `AuthLayout`, `AppShell` (user, nav by role, children), `CourseCard`, `CourseGrid`, `CatalogHeader`, `CourseLanding`, `LessonLayout` (outline, children, prev/next). Every page renders through slots.
- `src/themes/registry.ts`: lazy imports per theme; `loadSlots(id)` merges the theme's slots over Bosla's (fallback).
- `src/themes/options.ts`: zod `themeOptions` (primary, secondary, background, text as strict `#RRGGBB`; font pair enum; radius none|sm|md|lg|xl; buttonStyle solid|outline|pill|sharp; headerStyle/footerStyle/cardStyle from the theme's lists; mode light|dark|system); overrides become inline CSS variables on `<html>` (strict validation = no CSS injection).
- Active theme and overrides in `settings` (`theme.active`, `theme.overrides.<id>`), read with `"use cache"` + `cacheTag("theme")`, falling back to Bosla if the DB is unreachable or the stored id is unknown. `FORCE_THEME=<id>` env for local previews only.
- Build **Bosla** fully, plus **two more complete themes that differ in layout, not just colors**: **Market** (dense marketplace: two-row header with a wide search and a category bar; compact hero with search; 4-column dense cards with price area; sticky purchase box on course landing; 4-column footer) and **Console** (app-like: dark side navigation on every page, dashboard-style home, list-row course cards, minimal footer). Original designs only: don't copy any existing commercial theme's code, images, text or name.
- **Theme Studio** `/admin/themes` (super admin): cards with real screenshots (generate with a Playwright script into `public/theme-screenshots/`), name, description, Preview (signed httpOnly preview cookie valid only for the super admin's session; banner with "Back" and "Activate"; other users never see it), Customize (form with live preview iframe; save; reset to defaults), Activate (writes setting, `updateTag("theme")`, audited).

UX copy: Egyptian Arabic, short, plain verbs ("ادخل", "اعمل حساب", "اتأكد", "شغّل", "الجزء اللي بعده", "ابعت اللينك تاني"). English UI equivalent in `en.json`. Empty states, loading states (skeletons inside Suspense fallbacks) and error states on every list and form.

Mobile-first: every page at 375 px with **no horizontal page scroll** (wide tables scroll inside `overflow-x-auto`).

---

## 10. Security and non-functional requirements

| ID      | Requirement                                                                                                                                | Target / verification                                                                        |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| NFR-001 | Public pages under load                                                                                                                    | k6: 50 VUs ramp, p95 < 400 ms, < 1% errors (`tests/load/public-pages.js`)                    |
| NFR-002 | Sign-in under load                                                                                                                         | k6: 20 VUs constant 60 s with fixture users (`pnpm load:fixtures`), p95 < 1.5 s, < 1% errors |
| NFR-003 | Lighthouse mobile ≥ 90 (perf, a11y, best practices, SEO) on home, catalog, course, lesson                                                  | report numbers in REPORT.md                                                                  |
| NFR-004 | Brute-force protection: rapid wrong sign-ins get HTTP 429                                                                                  | k6 `rate-limit.js`                                                                           |
| NFR-005 | Every service mutation checks a capability                                                                                                 | integration tests per service                                                                |
| NFR-006 | Paid files and videos only via signed URLs ≤ 10 min                                                                                        | integration test asserts expiry                                                              |
| NFR-007 | Upload type allow-list and size limits (§8.3)                                                                                              | tests                                                                                        |
| NFR-008 | CSP header (no `unsafe-eval` except where Pyodide workers need it, documented), webhook signature checks, no secrets in client bundle      | review + test                                                                                |
| NFR-009 | Privacy: only the listed profile fields; no third-party trackers; cookieless analytics only                                                | review                                                                                       |
| NFR-010 | WCAG 2.1 AA                                                                                                                                | Playwright + `@axe-core/playwright` on key pages (allowed dev dependency)                    |
| NFR-011 | 375 px, RTL and LTR, no horizontal scroll                                                                                                  | Playwright mobile project on every page type                                                 |
| NFR-012 | Backup script (`pnpm db:backup` → pg_dump to a timestamped file) and a documented restore                                                  | README                                                                                       |
| NFR-013 | Site renders with the default theme when the DB is unreachable                                                                             | integration test                                                                             |
| NFR-014 | Audit rows on every sensitive change                                                                                                       | integration tests assert them                                                                |
| NFR-015 | CI runs lint, format, typecheck, unit, migrate, seed, integration, build, E2E, k6 pages + rate-limit, with Postgres and SeaweedFS services | `.github/workflows/ci.yml`                                                                   |

---

## 11. Background jobs (`pnpm worker`, pg-boss)

Idempotent handlers, each audited when it changes data:

- `installments.daily` (cron daily 06:00 Asia/Riyadh): reminders at −3 and −1 days, mark `due`, mark `overdue` + lock enrollment after grace.
- `enrollments.expire` (daily): active enrollments past `ends_at` → `expired`.
- `exams.autosubmit` (every minute): attempts past deadline without submission.
- `notifications.deliver` (queue): email via the outbox + web push; record failures, retry with backoff, never block the user action.
- `files.cleanup` (daily): delete `files` rows never confirmed after 24 h and their objects; delete stale watermarked copies after 7 days.

---

## 12. Seed data

- `pnpm db:seed` (idempotent): universities **Umm Al-Qura University** (branches: Al-Abidiyah, Al-Zahir, Al-Qunfudhah, Al-Lith) and **King Abdulaziz University** (Jeddah, Rabigh); tracks **Qudurat**, **Tahsili**; default settings.
- `pnpm db:seed:demo` (refuses in production): demo teacher, demo admin (`admin@nata3lm.test`) and student (`student@nata3lm.test`) with a printed dev password; 3 published courses — **Data Structures (CS 214, Umm Al-Qura, Al-Abidiyah only)**, **Digital Logic Design (CS 201)**, **Qudurat: Quantitative from scratch** — each with units, lessons (one free preview each) whose bodies use **every block type** and real public YouTube ids; products (term with 3 installment dates, lifetime, bundle), a coupon `WELCOME10`, a marketer code, an activation-code batch; quizzes and one timed exam with all six question types.
- Content language: Egyptian Arabic explanations with English technical terms; English exam prompts with Arabic meaning and explanation.

---

## 13. Tests (must exist and pass)

**Unit (Vitest, no DB):** money math and rounding, installment schedule (RULE-006 all cases incl. last-date and rounding), price breakdown with coupon + referral + credit, quiz checking for all 6 types, lesson body schema (valid + unsafe links + nested containers rejected), video parser, theme options (CSS injection rejected), i18n dictionary key parity, permissions matrix, locale negotiation, viz logic, Bunny token.

**Integration (Vitest, real Postgres + real S3 API, sequential):** sign-up → verify → sign-in, device limit (3rd refused, staff exempt, sign out a device then allowed), suspension, role changes, password reset; profile references; course lifecycle + revisions; uploads (signed PUT, size mismatch, type rejection) and watermark; access matrix (free preview signed out, paid locked, enrolled, expired, locked, archived); checkout recompute ignores client totals; bank transfer approve/reject; installments job (reminders once, lock after grace, unlock on payment, idempotent second run); coupon race (two parallel redemptions of a 1-use coupon → one succeeds); code redemption race; ledger entries per payment + refund reversal + payout; exam deadline and no-answers payload; Q&A visibility; notifications created per event; audit rows.

**E2E (Playwright, production build, 375 px and 1280 px, AR and EN, no console errors):** home/redirects/404; sign-up via the mailbox helper (reads `email_outbox`) → onboarding; catalog browse + branch filter + search; free preview signed out; buy by bank transfer → admin approves → lesson opens; installments flow with a due date moved to the past + run the job → locked → pay → unlocked; activation code; teacher creates course → submit → admin approves → visible; lesson editor; timed exam; assignment graded; Theme Studio preview + activate + every theme renders the main pages.

**Load (k6):** `public-pages.js`, `auth.js`, `rate-limit.js` (§10).

---

## 14. Build order (commit after each phase; run all checks before committing)

1. Foundation: tooling, i18n routing (`proxy.ts`, dictionaries), DB + migrations, settings/audit, theme system + Bosla, home page, CI.
2. Accounts: Better Auth, roles, device limit, profiles, admin users, emails.
3. Catalog: reference data, courses, structure, review/publish, public catalog pages.
4. Lessons: video, block schema + renderer + editor + MDX import, files/attachments/watermark, access, player, revisions.
5. Commerce I: products, checkout, bank transfer, approvals, codes, manual activation, enrollments.
6. Commerce II: installments + jobs, coupons, referrals, marketers, refunds, ledger, payouts, Moyasar test mode.
7. Assessment: quizzes, exams, assignments, labs + workers.
8. Engagement: progress, Q&A, notifications (bell, email, push), PWA.
9. Widgets: the 15 visualizations.
10. Admin reports, settings, audit viewer, broadcast.
11. Themes Market + Console + Theme Studio.
12. Hardening: CSP, rate limits, a11y (axe), Lighthouse, k6, backup script, README, REPORT.

## 15. Final self-check (put the answers in REPORT.md)

- Every RULE-001…023 → the test name that proves it.
- Every page in §5 → exists, works at 375 px, AR and EN.
- Output of: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`, `pnpm test:e2e`, the three k6 scripts.
- `grep -rn "TODO\|FIXME\|mock\|fake\|lorem" src` → explain every hit.
- No raw hex in `src/themes/**/components` or `src/components` (except brand logos like Google's).
- What you didn't finish, honestly.

Out of scope: native mobile apps, live classes, open marketplace, certificates, ad pixels, WhatsApp notifications, Tabby/Tamara, VAT/ZATCA invoices, real Moyasar live mode, any cloud deployment.
