# TECHNICAL_DECISIONS

> **للمالك:** هنا كل قرار تقني اتاخد وسببه، وشكل قاعدة البيانات، وهيكل الملفات، والتكلفة. أي قرار يتغير يتكتب هنا الأول وسبب تغييره.

_Last updated: 2026-11-10._

---

## 1. Stack (decided)

| Concern          | Choice                                                                                                                                                          | Why                                                                                                                                                                                                                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language         | **TypeScript** everywhere                                                                                                                                       | One language for UI, API, grading logic and jobs. Exam grading must run on the server and shares code with the client-side quiz checks. Existing widgets/labs are TS/React. Easiest for the owner + AI agents to maintain. (Spring Boot was considered and rejected: two languages, grading logic duplicated, slower MVP.) |
| Framework        | **Next.js (App Router)**, Node runtime, `output: "standalone"` Docker image                                                                                     | SSR for SEO pages, server actions + route handlers for the API, one deploy                                                                                                                                                                                                                                                 |
| UI               | React 19, **Tailwind CSS v4** with design tokens, Radix primitives where needed, `motion` for animation                                                         | Same base as the existing site → port components                                                                                                                                                                                                                                                                           |
| Database         | **PostgreSQL 17** (Ghaymah managed)                                                                                                                             | Relational data: orders, installments, ledger; transactions                                                                                                                                                                                                                                                                |
| ORM / migrations | **Drizzle ORM** + drizzle-kit migrations                                                                                                                        | Typed SQL, no heavy runtime, readable migrations                                                                                                                                                                                                                                                                           |
| Auth             | **Better Auth** (email/password, Google, sessions in DB)                                                                                                        | Self-hosted, free, TS-native; the sessions table drives the 2-device limit                                                                                                                                                                                                                                                 |
| Validation       | **zod** at every boundary (forms, actions, webhooks, editor JSON)                                                                                               | One schema → types + runtime checks                                                                                                                                                                                                                                                                                        |
| Business logic   | `src/server/modules/*/service/*`: business rules, **every permission check here**; SQL in `repository/`                                                         | Thin routes; a future mobile API reuses the services                                                                                                                                                                                                                                                                       |
| Background jobs  | **pg-boss** (queue + cron on Postgres) running inside a separate `worker` process of the same image                                                             | Installment reminders/locks, emails, push, video webhooks. No Redis needed                                                                                                                                                                                                                                                 |
| File storage     | **Ghaymah S3 bucket** (S3 API) via `@aws-sdk/client-s3`; private objects + short-lived signed URLs                                                              | Receipts, attachments, assignment uploads, hosted video                                                                                                                                                                                                                                                                    |
| PDF watermark    | `pdf-lib` on the server, streams a stamped copy (student email + date)                                                                                          | View-only and download both stamped                                                                                                                                                                                                                                                                                        |
| Video            | `VideoSource` union: `youtube` · `gdrive` · `hosted` (HLS in the bucket, or **Bunny Stream** if the bucket egress price is high: decided in S4 after measuring) | Owner wants several sources per lesson                                                                                                                                                                                                                                                                                     |
| Editor           | **Tiptap** (ProseMirror) with custom nodes: callout, tabs, steps, math (KaTeX 0.16), code (Shiki), quiz/check, visualization, lab, video, attachment            | Non-programmers can author; output is JSON validated by zod                                                                                                                                                                                                                                                                |
| MDX/HTML import  | `next-mdx-remote` compile → converter to Tiptap JSON for known components; unknown HTML kept in a sandboxed "HTML block" (iframe `sandbox`)                     | AI-generated lessons (existing LECTURE_PROMPT) can be pasted                                                                                                                                                                                                                                                               |
| Code labs        | Web Workers (Pyodide, sql.js, JS) ported from the existing `lib/runners`                                                                                        | Student code never runs on our server                                                                                                                                                                                                                                                                                      |
| i18n             | **next-intl**, locales `ar` (default, RTL) and `en`; URL prefix `/ar`, `/en`                                                                                    | AR + EN from day one                                                                                                                                                                                                                                                                                                       |
| Email            | **Resend** (React Email templates)                                                                                                                              | 3,000 emails/month free                                                                                                                                                                                                                                                                                                    |
| Push             | **Web Push** (VAPID, `web-push` lib) + service worker (PWA)                                                                                                     | Free                                                                                                                                                                                                                                                                                                                       |
| Payments         | `PaymentProvider` interface: `manual`, `bank_transfer`, `activation_code`, `moyasar`                                                                            | Gateway pluggable; Moyasar in test mode until a legal entity exists                                                                                                                                                                                                                                                        |
| Analytics        | **Umami** self-hosted on Ghaymah (free-tier app)                                                                                                                | Cookieless, no consent banner, PDPL friendly                                                                                                                                                                                                                                                                               |
| Tests            | **Vitest** (unit + integration with a real Postgres), **Playwright** (E2E)                                                                                      |                                                                                                                                                                                                                                                                                                                            |
| Lint/format      | ESLint (strict react-hooks), Prettier, `tsc --noEmit`                                                                                                           |                                                                                                                                                                                                                                                                                                                            |
| Package manager  | **pnpm**                                                                                                                                                        | Same as the existing repo                                                                                                                                                                                                                                                                                                  |
| CI               | GitHub Actions: lint, typecheck, test, build, E2E on PR                                                                                                         |                                                                                                                                                                                                                                                                                                                            |
| Hosting          | **Ghaymah**: `web` app + `worker` app (same image), Postgres, bucket, Umami                                                                                     | Owner already has an account; cheap                                                                                                                                                                                                                                                                                        |
| Monitoring       | Ghaymah app logs + Sentry free tier (errors)                                                                                                                    |                                                                                                                                                                                                                                                                                                                            |

## 2. Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / PWA"]
    UI["Next.js pages (RSC + client islands)"]
    W["Web Workers: Pyodide, sql.js, JS"]
    SW["Service worker: push, offline shell"]
  end
  subgraph Ghaymah
    WEB["web: Next.js server<br/>routes, server actions, webhooks"]
    WRK["worker: pg-boss jobs<br/>reminders, locks, emails, push"]
    PG[("PostgreSQL")]
    S3[("S3 bucket<br/>files, receipts, HLS")]
    UM["Umami analytics"]
  end
  YT["YouTube / Google Drive embeds"]
  BN["Bunny Stream (optional)"]
  RS["Resend email"]
  MY["Moyasar (when live)"]
  GO["Google OAuth"]

  UI --> WEB
  UI -. signed URL .-> S3
  UI -. embed .-> YT
  UI -. embed .-> BN
  UI --> UM
  WEB --> PG
  WEB --> S3
  WEB --> GO
  WEB --> MY
  MY -- webhook --> WEB
  WRK --> PG
  WRK --> RS
  WRK -- web push --> SW
```

Layering inside the app:

```
route / server action / route handler   (thin: parse input with zod, get session, call service)
        │
src/server/modules/*/service/*            (business rules + authorization + transactions; SQL in repository/)
        │
src/server/db (Drizzle schema, queries)   src/server/integrations/* (s3, email, push, payments, video)
```

Rules (same idea as the old site's AGENTS.md):

1. Pages never touch the DB directly; they call services.
2. Every service function takes the `actor` (session user) and checks the permission itself.
3. Money is stored as **integer halalas** (SAR × 100). No floats.
4. Every state change on orders/enrollments/payments/ledger writes an **audit log** row in the same transaction.
5. Exam answers live only on the server; the client gets questions without `answer`.

## 3. Database (ERD)

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ accounts : "oauth/password"
  users ||--o| student_profiles : has
  users ||--o{ user_roles : has
  universities ||--o{ branches : has
  universities ||--o{ courses : "subject of"
  tracks ||--o{ courses : "Qudurat/Tahsili"
  student_profiles }o--|| universities : studies_at
  student_profiles }o--|| branches : campus
  courses ||--o{ course_staff : "teachers, assistants"
  courses ||--o{ units : has
  units ||--o{ lessons : has
  lessons ||--o{ lesson_revisions : drafts
  lessons ||--o{ attachments : has
  files ||--o{ attachments : stored
  courses ||--o{ assessments : has
  lessons ||--o{ assessments : "optional"
  assessments ||--o{ questions : has
  assessments ||--o{ attempts : taken
  assessments ||--o{ submissions : "file assignments"
  products ||--o{ product_items : includes
  product_items }o--|| courses : course
  users ||--o{ orders : places
  orders }o--|| products : for
  orders ||--o{ installments : "plan"
  orders ||--o{ payments : paid_by
  orders }o--o| coupons : uses
  orders }o--o| marketer_codes : attributed
  activation_codes }o--|| products : unlocks
  users ||--o{ enrollments : has
  enrollments }o--|| courses : grants
  enrollments }o--o| orders : source
  users ||--o{ ledger_entries : earns
  payouts ||--o{ ledger_entries : settles
  orders ||--o{ refund_requests : has
  users ||--o{ lesson_progress : tracks
  lessons ||--o{ lesson_threads : "Q&A"
  lesson_threads ||--o{ thread_replies : has
  users ||--o{ notifications : receives
  users ||--o{ push_subscriptions : has
```

### Main tables (columns abbreviated)

**Identity**

- `users`: id, name, email (unique), email_verified, image, locale, status (`active|suspended`), created_at
- `accounts`, `sessions`, `verifications`: Better Auth. `sessions` gets `device_label`, `user_agent`, `ip`, `last_seen_at`, `revoked_at`
- `user_roles`: user_id, role (`student|teacher|marketer|assistant_admin|super_admin`)
- `student_profiles`: user_id, stage (`university|high_school`), university_id, branch_id, major, level, track_id, grade

**Catalog & content**

- `universities` (name_ar, name_en, slug), `branches` (university_id, name_ar, name_en), `tracks` (`qudurat|tahsili|…`)
- `courses`: id, slug, kind (`university_subject|track_course|general`), university_id?, track_id?, title_ar/en, summary, cover, color, term_label, term_ends_at?, status (`draft|in_review|published|archived`), group_link?, created_by
- `course_staff`: course_id, user_id, role (`teacher|assistant`), revenue_share_bps (basis points, e.g. 4000 = 40%)
- `units`: course_id, position, title
- `lessons`: unit_id, position, slug, title, is_free_preview, video jsonb (`VideoSource`), body jsonb (Tiptap doc), estimated_minutes, published_revision_id
- `lesson_revisions`: lesson_id, body, video, author_id, status (`draft|in_review|approved|rejected`), review_note
- `files`: id, bucket_key, mime, size, sha256, owner_id, purpose (`attachment|receipt|submission|video|image`)
- `attachments`: lesson_id, file_id, title, downloadable (bool)
- `review_requests`: course_id, submitted_by, decided_by, decision, note

**Assessment**

- `assessments`: id, course_id, lesson_id?, kind (`quiz|exam|assignment|lab`), title, time_limit_sec?, max_attempts?, opens_at?, closes_at?, pass_score?, show_answers (`never|after_submit|after_close`)
- `questions`: assessment_id, position, type, prompt_en, prompt_ar, data jsonb (options, etc.), answer jsonb (**server-only**), explanation_ar, points
- `attempts`: assessment_id, user_id, started_at, deadline_at, submitted_at, answers jsonb, score, question_order jsonb
- `submissions`: assessment_id, user_id, file_id?, text?, submitted_at, score?, feedback?, graded_by?, graded_at?

**Commerce**

- `products`: id, type (`term|lifetime|lesson|bundle`), title, price_halalas, old_price_halalas?, access_days? / access_until?, installments_allowed, installment_count, active
- `product_items`: product_id, course_id?, lesson_id?
- `orders`: id, user_id, product_id, subtotal, discount, total (halalas), coupon_id?, marketer_code_id?, referral_code_id?, plan (`full|installments`), status (`pending|pending_review|paid|partially_paid|cancelled|refunded`)
- `installments`: order_id, seq, amount, due_at, paid_at?, status (`upcoming|due|overdue|paid|waived`)
- `payments`: id, order_id, installment_id?, provider (`manual|bank_transfer|activation_code|moyasar`), amount, status (`pending_review|succeeded|rejected|refunded`), provider_ref?, receipt_file_id?, reviewed_by?, reviewed_at?
- `activation_codes`: id, code_hash, batch_id, product_id, expires_at?, redeemed_by?, redeemed_at?
- `enrollments`: user_id, course_id, order_id?, starts_at, ends_at?, status (`active|locked|expired|refunded|revoked`), lock_reason?
- `coupons`: code, kind (`percent|fixed`), value, starts_at, ends_at, max_uses, per_user_limit, product_scope jsonb; `coupon_redemptions`
- `referral_codes`: user_id, code; `referral_rewards`
- `marketer_codes`: user_id, code, commission_bps, student_discount_bps, active; `attributions` (visitor/user, code, expires_at)
- `ledger_entries`: id, beneficiary_id, kind (`teacher_share|marketer_commission|payout|refund_reversal|adjustment`), amount (signed halalas), order_id?, payout_id?, created_at
- `payouts`: id, beneficiary_id, amount, method, reference, paid_at, recorded_by
- `refund_requests`: order_id, reason, consumption_bps, status, decided_by, decided_at

**Engagement & ops**

- `lesson_progress`: user_id, lesson_id, video_seconds, video_percent, read_percent, completed_at?
- `favorites`, `watch_history`
- `lesson_threads` (lesson_id, user_id, body, status `open|answered|hidden`), `thread_replies`
- `notifications`: user_id, type, payload jsonb, read_at; `push_subscriptions`; `notification_prefs`
- `audit_log`: actor_id, action, entity, entity_id, before jsonb, after jsonb, at, ip
- `settings`: key, value jsonb (grace_days, refund_window_days, refund_max_consumption_bps, device_limit, bank_details)

## 4. Folder structure

```
edu-platform/
  AGENTS.md  CLAUDE.md  README.md
  docs/  PROJECT_REQUIREMENTS.md  TECHNICAL_DECISIONS.md  PROJECT_STATUS.md  design/
  messages/            ar.json  en.json
  public/              icons, manifest.webmanifest, workers/ (python.js, javascript.js, sql.js)
  src/
    app/[locale]/
      (public)/        home, universities, tracks, courses/[slug], bundles, r/[code], legal pages
      (auth)/auth/     sign-in, sign-up, verify, reset
      app/             student area
      learn/[course]/[lesson]/
      teach/           teacher area
      partner/         marketer area
      admin/           admin area
    app/api/           auth/[...all], webhooks/moyasar, files/[id], push
    components/
      ui/              design system (Button, Card, Dialog, Table, …)
      layout/          shells per area (public, student, teacher, admin)
      editor/          Tiptap editor + custom node views
      blocks/          lesson renderers (callout, quiz, viz, lab, video, attachment)
      viz/  labs/      ported from eltony-learning
  backend/             server code, packaged by module (ADR-014) (was src/server)
      modules/<module>/  users, catalog, lessons, engagement, notifications, assessments, commerce,
                         loyalty, reports, settings. Inside every module, one folder per layer:
        controller/      <d>.controller.ts  server actions ("use server"): mutations from the UI
                         <d>.queries.ts     page loaders (reads, `use cache`)
                         <d>.handlers.ts    called by app/api route handlers (webhooks)
        service/         <d>.service.ts     business rules, permissions, transactions; no SQL
        repository/      <d>.repository.ts  the only code that queries the database (Drizzle)
        dto/             <d>.dto.ts         zod input schemas + the output types services return
        mapper/          <d>.mapper.ts      repository rows → DTOs
        entity/          <d>.entity.ts      the module's tables (Drizzle)
      common/            executor.ts (db or transaction type), audit.repository.ts,
                         action-result.ts (errors → codes), permissions.ts, columns.ts
      db/                client.ts, schema.ts (re-exports every entity; drizzle-kit reads it), migrations/
      auth/            better-auth config, session helpers, device limit
      integrations/    s3.ts, email.ts, push.ts, video/, payments/ (manual, transfer, code, moyasar)
      jobs/            pg-boss worker + job handlers
      permissions.ts   role → capability map
    lib/               pure shared logic (quiz checking, money, dates, slug, bidi), zod schemas
  tests/               unit/, integration/, e2e/
  Dockerfile  docker-compose.dev.yml (Postgres + MinIO for local dev)
```

## 5. Cost estimate (monthly, year 1, < 500 students)

| Item                                                   | Cost                      |
| ------------------------------------------------------ | ------------------------- |
| Ghaymah `web` app g5.large (2 GB)                      | $3.24                     |
| Ghaymah `worker` app g4.medium (1 GB)                  | $2.02                     |
| Managed PostgreSQL                                     | $5.00                     |
| Umami on free-tier app (uses the same Postgres)        | $0                        |
| S3 bucket storage + egress                             | ~$2–10 (to measure in S4) |
| Hosted video (if Bunny Stream: ~200 GB/month delivery) | ~$1–5                     |
| Resend email (≤ 3,000/month)                           | $0                        |
| Sentry (free tier)                                     | $0                        |
| Domain (.com ~$12/year)                                | ~$1                       |
| **Total**                                              | **≈ $15–30 / month**      |

One-off or later: Moyasar fees per transaction (~2.75% + 1 SAR on cards, lower on mada), Saudi freelance license fee, Google Workspace email (optional).

## 6. Decision log

- 2026-11-10 · TypeScript full-stack (Next.js) instead of Spring Boot: owner approved after the comparison.
- 2026-11-10 · Hosting on Ghaymah (owner's account): pricing checked (app tiers $0–7.92, Postgres $5, Redis $3).
- 2026-11-10 · No Redis: pg-boss on Postgres covers jobs at this scale.
- 2026-11-10 · Money in integer halalas; percentages in basis points.
- 2026-11-10 · **No Ghaymah resources during development** (owner): code lives on GitHub only; development and tests run locally (Docker Postgres + MinIO). Ghaymah is used only at launch (S11). The "staging deploy" step at the end of each sprint is replaced by local verification + GitHub CI.
- 2026-11-10 · Multi-theme system approved (see `THEME_SYSTEM_PLAN.md`): `src/themes` slots + registry, active theme + overrides in `settings`, Super Admin only.
- 2026-11-10 · Brand name: **نتعلم (Nata3lm)**. Default theme keeps the name "Bosla" (direction C).
- 2026-11-10 · S1: Next.js **16.4** with **Cache Components** (`use cache` + `cacheTag`); `proxy.ts` replaces middleware; i18n uses the built-in pattern instead of next-intl. Local Postgres via Docker on port 5433.
- 2026-11-10 · S2: Better Auth 1.7 with plural Drizzle tables; device limit enforced in `databaseHooks.session.create.before` (students only); emails go through `email_outbox` (dev mailbox, Resend in production).
- 2026-11-10 · **k6** for load and security checks (owner's request): `tests/load/*.js`; CI runs the public-pages load and the sign-in rate-limit check on every PR. `AUTH_RATE_LIMIT_MAX` raises auth limits for local load tests only.
- 2026-11-10 · S3: course status machine `draft → in_review → published → archived (→ draft)`; a teacher edits only drafts, admins anytime; units/lessons can't be deleted from a published course. Public catalog reads use `use cache` + tag `catalog`, refreshed by every catalog action.
- 2026-11-10 · S4: local and CI object storage is **SeaweedFS** (S3 API); MinIO stopped publishing public images. Production stays the Ghaymah bucket. Video ids only (never URLs) are stored; Bunny URLs are token-signed for 10 minutes.
- 2026-11-12 · **Console is the main theme** (owner: "كمل ع الثيم دا مش بوصلة"). Active theme set to `console` in `settings` (audited); `DEFAULT_THEME` moves from `bosla` to `console` (T-012). Bosla and Market stay installed as alternatives in the Theme Studio. Impact: new UI tasks are designed and screenshotted in Console first.
- 2026-11-15 · **ADR-014 Backend packaged by module, layered inside** (owner: "controller - services - repository - dto - mapper - entity", then "every module in one package, e.g. users, with controller, service and repo packages inside"). Each module is `src/server/modules/<module>/` with `controller/ service/ repository/ dto/ mapper/ entity/`. Request flow: page / client form → **controller** (`<d>.controller.ts` server action or `<d>.queries.ts` loader) → **service** (permissions with `assertCan`, rules, `db.transaction`) → **repository** (Drizzle queries on **entities**) → rows → **mapper** → **DTO** back to the controller. A service may call another module's service (e.g. orders → loyalty), never another module's repository directly unless it owns the data. Inputs are validated in the service with the zod schemas in `dto/`. Rules: controllers never import repositories, entities or drizzle; services never import drizzle or entities (they call repositories); repositories hold no business rules or permission checks. Next.js forces two controller files per domain: mutations must live in a `"use server"` file, and cached reads must not (they'd become public endpoints). The import rules are enforced by ESLint (`no-restricted-imports` in `eslint.config.mjs`): a wrong import fails `pnpm lint`. Pages and components may import DTO types and `import type` from services, nothing else below controllers.
- 2026-11-15 · **Repo split into `backend/`, `frontend/`, `shared/`** (owner request). The Next.js project directory is `frontend/` (`next dev|build|start frontend`, `turbopack.root` and `outputFileTracingRoot` = repo root so it compiles `../backend` and `../shared`; root `.env*` loaded in `frontend/next.config.ts`). The standalone server is `frontend/server.js` in the image. `shared/` holds only dependency-free code used by both sides; the theme registry (components) stays in the frontend, theme ids live in `shared/themes.ts`.
- Resolved: hosted video backend → Bunny Stream (ADR-009) (bucket HLS vs Bunny Stream): decided in S4 after measuring bucket egress pricing.
