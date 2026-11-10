# Nata3lm: Architecture and decisions

Status: **Approved** by the owner on 2026-11-10 (Phases 1–4 approved explicitly; Phases 5–8 pre-approved by the owner) · Version 1.0

> **للمالك:** ده شكل النظام من بره ومن جوه، والقرارات الكبيرة متسجلة كـ ADR. كل ADR فيه القرار وسببه والبديل اللي اترفض. الجديد هنا قرار الفيديو (Bunny Stream)، وقرار تشغيل المهام في الخلفية.

## 1. System context (C4 level 1)

| Actor / system                                                               | Interaction                                                          |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Visitor, Student, Teacher, Assistant, Marketer, Assistant admin, Super admin | Web browser / installed PWA (AR/EN)                                  |
| Google                                                                       | OAuth sign-in (optional, FR-004)                                     |
| Resend                                                                       | Outgoing email (FR-093)                                              |
| Bunny Stream                                                                 | Paid video storage, encoding, HLS delivery with signed URLs (FR-040) |
| YouTube / Google Drive                                                       | Embedded free/demo videos (FR-040)                                   |
| Moyasar                                                                      | Card/mada/Apple Pay payments (test mode in R1, live in P2) (FR-073)  |
| Web Push services (browser vendors)                                          | Push notifications (FR-093)                                          |
| GitHub                                                                       | Code, CI                                                             |
| Ghaymah                                                                      | Hosting at launch (S11)                                              |

## 2. Containers (C4 level 2)

| Container          | Tech                                               | Responsibility                                                                                                                 |
| ------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **web**            | Next.js 16 (App Router, Cache Components), Node 24 | Pages, server actions, route handlers (auth, webhooks, signed file URLs), all business services                                |
| **worker**         | Same image, `node worker` entry, pg-boss           | Scheduled and queued jobs: installment reminders and locks, term expiry, email/push sending, Bunny webhooks follow-up, cleanup |
| **PostgreSQL 17**  | Managed (Ghaymah)                                  | All relational data + job queue (pg-boss)                                                                                      |
| **Object storage** | S3 API (Ghaymah bucket; MinIO locally)             | Receipts, attachments, assignment uploads, images                                                                              |
| **Umami**          | Small container + same Postgres (own schema)       | Cookieless analytics                                                                                                           |

Browser-side: Web Workers for student code (Pyodide, sql.js, JS); service worker for push and the offline shell.

## 3. Components inside `web` (C4 level 3, summarized)

`app/[locale]/**` (pages: thin) → `server/actions`, `server/loaders` (session + input parsing) → **`server/services/*`** (rules, permissions, transactions, audit) → `server/db` (Drizzle) and `server/integrations/*` (email, storage, video, payments, push). Themes (`src/themes`) are presentation only.

## 4. Cross-cutting

- **AuthN:** Better Auth sessions (DB), email verification, Google optional, 2-device rule at session creation.
- **AuthZ:** role → capability map; every service checks; pages hide UI but never decide.
- **Caching:** public catalog via `use cache` + tags (`catalog`, `theme`), refreshed by mutations; user data never cached on the server.
- **Files/video access:** a service checks enrollment, then returns a signed URL (≤ 10 min). Bunny token-authenticated URLs for video.
- **Jobs:** idempotent handlers (safe to retry), each run audited when it changes data (e.g. lock).
- **Observability:** structured logs (Ghaymah), Sentry free tier for errors, k6 in CI for performance budgets, `/api/health` for uptime checks.
- **Failure behavior:** email/push failures are recorded and retried by the worker, never block the user action; payment webhooks are verified and idempotent; DB outage shows the default theme and an error page, not a crash.

## 5. Architecture Decision Records

| ADR     | Decision                                                                                                                                                                                                                                                                                                                                       | Status                |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| ADR-001 | **TypeScript full-stack on Next.js** (not Spring Boot). Reason: grading logic shared client/server, existing React widgets, one deploy, maintained by owner + AI agents.                                                                                                                                                                       | Accepted (2026-11-10) |
| ADR-002 | **PostgreSQL + Drizzle**, money in halalas, % in basis points.                                                                                                                                                                                                                                                                                 | Accepted              |
| ADR-003 | **Better Auth** with DB sessions; device limit in the session-create hook.                                                                                                                                                                                                                                                                     | Accepted              |
| ADR-004 | **Service layer owns rules and permissions**; pages/actions are thin; one owner service per table.                                                                                                                                                                                                                                             | Accepted              |
| ADR-005 | **Theme system**: slot contracts + lazy registry; active theme in `settings`; super admin only.                                                                                                                                                                                                                                                | Accepted              |
| ADR-006 | **Built-in Next.js i18n** (`[locale]`, dictionaries, `proxy.ts`) instead of next-intl.                                                                                                                                                                                                                                                         | Accepted              |
| ADR-007 | **No cloud resources during development**; GitHub + local Docker; Ghaymah at launch.                                                                                                                                                                                                                                                           | Accepted (owner)      |
| ADR-008 | **k6** for load and rate-limit checks in CI.                                                                                                                                                                                                                                                                                                   | Accepted (owner)      |
| ADR-009 | **Paid video on Bunny Stream** (HLS, token-signed URLs, domain lock); free/demo videos on YouTube/Drive embeds behind the same `VideoSource` interface. Cost estimate USD 6–65/month at ~1.1 TB (prices to verify before signing up). Rejected: own HLS on the bucket (unknown egress price, encoding work), YouTube for paid (no protection). | Accepted (2026-11-10) |
| ADR-010 | **pg-boss worker** in a second process of the same image for scheduled/queued work. Rejected: cron inside the web process (lost on restart, double runs when scaled), Redis queues (extra service and cost).                                                                                                                                   | Accepted (2026-11-10) |
| ADR-011 | **Append-only ledger** for teacher/marketer/student credit balances.                                                                                                                                                                                                                                                                           | Accepted (2026-11-10) |
| ADR-012 | **Payment provider interface** (`bank_transfer`, `activation_code`, `manual`, `moyasar`); Moyasar in test mode until a legal entity exists.                                                                                                                                                                                                    | Accepted (2026-11-10) |
| ADR-013 | **Single region**, single `web` + single `worker` instance at launch; scale up the instance before scaling out.                                                                                                                                                                                                                                | Accepted (2026-11-10) |

## 6. Risks found in this review

| #   | Risk                                                                                       | Impact                       | Mitigation                                                                                           |
| --- | ------------------------------------------------------------------------------------------ | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| R-1 | Ghaymah's data-center region is not verified; if far from Saudi Arabia, page latency rises | Slower pages for students    | Verify the region before S11; static assets and video are served by CDNs anyway (Bunny, Next static) |
| R-2 | Bunny pricing taken from memory                                                            | Budget                       | Verify on bunny.net before S4 implementation; set a monthly spend alert                              |
| R-3 | One `web` instance = no redundancy                                                         | Downtime during deploy/crash | Health checks + fast restart; accept for < 500 students (NFR-012 RTO 4 h)                            |
| R-4 | Several agents editing `docs/PROJECT_STATUS.md` cause merge conflicts (seen on PRs #2, #3) | Slower merges                | Move the work log to one file per entry (`docs/log/<date>-<agent>.md`) _(proposed)_                  |
