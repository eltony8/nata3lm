# PROJECT_STATUS

> **للمالك:** هنا المشروع واقف فين، والـ Sprint الحالي، والقرارات اللي مستنياك. لما ترجع تشتغل قول: "اقرا docs/PROJECT_STATUS.md وكمّل".

_Last updated: 2026-11-12 by Claude (Opus 5.5)._

## Overall progress: **~80%** (backend S1–S11 done; UI tasks T-007…T-015 with Antigravity; then full E2E, CSP and the launch checklist)

| Sprint | Goal                                                                                                                                     | State                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| S0     | Requirements, technical decisions, name, visual direction (**approval gate**)                                                            | ✅ done: name **نتعلم**, direction **C (Bosla)**, theme system plan approved                   |
| S1     | Foundation: repo, Next.js, Drizzle/Postgres (local Docker), i18n AR/EN, **theme architecture + Bosla theme**, GitHub CI                  | ✅ merged (PR #1)                                                                              |
| S2     | Accounts: email + Google auth, profiles (university/branch/track), 5 roles, 2-device limit                                               | ✅ backend + UI (T-002)                                                                        |
| S3     | Catalog: universities/branches/tracks, courses/units/lessons, teacher draft → review → publish; + 1 extra theme                          | ✅ backend + UI (T-003, T-004)                                                                 |
| S4     | Lesson experience: video sources, Tiptap editor + MDX import, ported viz blocks, attachments + watermark, free previews; + 1 extra theme | 🔵 backend ✅; UI: T-007 player, T-008 editor, T-011 widgets                                   |
| S5     | Commerce I: products, enrollments, manual activation, activation codes, bank-transfer approvals                                          | 🔵 backend ✅; UI: T-009                                                                       |
| S6     | Commerce II: installments + lock/unlock, coupons, referrals, marketer codes, refunds, ledger + payouts, Moyasar (test)                   | 🔵 backend ✅; UI: T-009                                                                       |
| S7     | Assessment I: 6 question types, server grading, timed exams                                                                              | 🔵 backend ✅; UI: T-010                                                                       |
| S8     | Assessment II: file assignments + grading, coding labs                                                                                   | 🔵 backend ✅ (assignments); labs run in the browser: T-011                                    |
| S9     | Engagement: progress, watch tracking, notifications (bell/email/push), Q&A, favorites/history                                            | 🔵 backend ✅ (2026-11-12); UI: T-013                                                          |
| S9.5   | **Theme Studio**: 7 more themes (10 total), gallery, preview, customize, activate (see THEME_SYSTEM_PLAN.md)                             | 🔵 3 themes (Bosla, Market, **Console = main**); studio backend ✅; UI: T-014                  |
| S10    | Analytics: admin reports, teacher/marketer dashboards, Umami                                                                             | 🔵 backend ✅ (2026-11-12); UI: T-014                                                          |
| S11    | Hardening & launch: security review, backups, a11y/perf, full E2E, **first Ghaymah deploy**, production + domain                         | 🔵 backend part ✅ (health, headers, deletion, Docker, backups); launch checklist in DEPLOY.md |

Each sprint ends with: lint ✓ typecheck ✓ tests ✓ E2E ✓ build ✓ → GitHub CI green (no Ghaymah until launch) → checked in the browser at 375px and desktop, AR and EN → this file updated.

## Waiting for the owner

1. ~~Pick a name~~ → **نتعلم (Nata3lm)**, chosen 2026-11-10.
2. ~~Pick a visual direction~~ → **C**, chosen 2026-11-10. Canvas: canvas with 3 directions (home page + mobile lesson page each):
   https://claude.ai/artifact/H2w9NbdmftabmHEjej2nM6
   - A · نبراس: dark, warm lantern glow (amber on navy), IBM Plex Sans Arabic + Reem Kufi
   - B · ذاكِر: paper and ink, editorial (Amiri headings, highlighter marks, teal action)
   - C · بوصلة: blueprint and signal, progress-path focused (indigo + cyan, Alexandria + Tajawal)
     Each name is paired with one look only for the demo; any name can take any direction.
3. Later (not blocking): Saudi freelance license → needed to switch the online gateway on.

## Name shortlist

Domain availability **not checked yet**: will check once 2–3 names are shortlisted.

| #   | Name                                 | Meaning / angle                             | Notes                                                                     |
| --- | ------------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | **نِبْراس — Nibras**                 | "lantern": lights up the hard parts         | Fits the glowing "signal" idea; works for university and Qudurat          |
| 2   | **ذاكِر — Thaker**                   | "study!": a direct, student-to-student tone | Short, memorable, an imperative verb like the CTA                         |
| 3   | **بوصلة — Bosla**                    | "compass": shows you the way to the exam    | Friendly, visual logo (a needle)                                          |
| 4   | **فَهْم — Fahm**                     | "understanding"                             | Very clear promise; may be taken                                          |
| 5   | **سُلَّم — Sullam**                  | "ladder": step-by-step progress             | Good for a progress-path design                                           |
| 6   | **دَرْبي — Darbi**                   | "my path"                                   | Personal, Gulf-friendly                                                   |
| 7   | **مَنْهَج — Manhaj**                 | "syllabus": we follow your course           | Strong for university, weaker for Qudurat                                 |
| 8   | **شارِح — Sharih**                   | "the explainer"                             | Says exactly what we do                                                   |
| 9   | **Eltony Academy — أكاديمية التوني** | Keeps the personal brand                    | Carries the existing audience; less neutral once there are other teachers |
| 10  | **قِمَّة — Qimma**                   | "peak": top grades                          | Motivational; common word, harder to own                                  |

Recommendation: **Nibras** (distinct, fits the visual identity, neutral across teachers), then **Thaker**.

## Decisions

- 2026-11-10 · Visual direction **C (blueprint and signal)** approved by the owner: light cool ground `#F5F7FB`, ink `#101828`, primary indigo `#4338CA`, signal cyan `#22D3EE` (text cyan `#0E7490`), Alexandria headings + Tajawal body, blueprint grid in the hero, a progress-path (route) as the signature element.

See `TECHNICAL_DECISIONS.md` → Decision log. Product decisions are in `PROJECT_REQUIREMENTS.md`.

## Delegated tasks

Tasks written by Claude for other agents. Each brief in `docs/tasks/` lists exact files, rules, tests and the definition of done. Claude reviews every PR before merge.

| Task                                                  | Agent              | Brief                                                       | State                                                        |
| ----------------------------------------------------- | ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------ |
| T-001 Info pages (about, FAQ, terms, privacy, refund) | Google Antigravity | [docs/tasks/T-001-info-pages.md](tasks/T-001-info-pages.md) | 🟡 PR open ([#2](https://github.com/eltony8/nata3lm/pull/2)) |
| T-002 Auth and account UI                             | Google Antigravity | [docs/tasks/T-002-auth-ui.md](tasks/T-002-auth-ui.md)       | 🟡 in progress                                               |

Live order and states: [docs/tasks/QUEUE.md](tasks/QUEUE.md).

## For Claude

Heavy or unclear items other agents ran into. Claude picks them up.

- _(empty)_

## Known issues

- None yet (no code).

## Work log

Newest first. Format: `date · model · what · files · checks · notes`.

- 2026-11-10 · Claude (Opus 5.5) · S3 backend (catalog): courses (university subject / track course / general) with branch scoping, course staff + revenue share (super admin only), units and lessons with ordering, teacher draft → submit → admin approve/request changes → published, archive/restore, catalog admin (universities, branches, tracks), public cached catalog reads (published only, no lesson bodies), actions + loaders for T-003/T-004 · checks: lint ✓ format ✓ typecheck ✓ unit ✓ (19) integration ✓ (30) build ✓ e2e ✓ (10) · notes: teachers can't edit a published course until lesson revisions arrive in S4
- 2026-11-10 · Claude (Opus 5.5) · S2 backend: Better Auth (email+password, verification, reset, optional Google), users/sessions/accounts/verifications, roles (initial student, SUPER_ADMIN_EMAILS bootstrap, `pnpm user:grant`), 2-device limit for students at session creation, suspension, student profiles + seeded universities/branches/tracks, email outbox (Resend when configured), server actions + loaders for T-002, k6 load tests (pages, sign-in, rate limit) · checks: lint ✓ format ✓ typecheck ✓ unit ✓ (16) integration ✓ (19) build ✓ e2e ✓ (10) k6 pages ✓ (50 VUs, p95 47ms, 0% errors) k6 auth ✓ (20 VUs, sign-in p95 861ms, 0% errors) k6 rate-limit ✓ · notes: Google sign-in untested (needs owner's OAuth client); emails stay in `email_outbox` until RESEND_API_KEY is set
- 2026-11-10 · Antigravity (Gemini) · T-001 info pages · files: src/themes/contracts.ts, src/themes/bosla/components/InfoPage.tsx, src/themes/bosla/index.ts, src/content/pages/_, src/app/[locale]/{about,faq,terms,privacy,refund-policy}/page.tsx, src/lib/site-links.ts, src/i18n/dictionaries/{ar,en}.json, tests/unit/info-pages.test.ts, tests/unit/themes.test.ts, tests/e2e/info-pages.spec.ts, docs/screenshots/_ · checks: lint ✓ format ✓ typecheck ✓ unit ✓ (14) integration ✓ (5) build ✓ e2e ✓ (34: 375px + 1280px) · notes: 5 info pages with Bosla design (desktop sticky TOC, mobile collapsible TOC, blueprint grid hero band, FAQ accordion), bilingual AR/EN with identical section IDs, 2 screenshots captured (/ar/terms mobile, /en/faq desktop)
- 2026-11-10 · Claude (Opus 5.5) · S1 foundation: Next.js 16.4 + Tailwind v4, AR/EN routing (proxy + dictionaries), Drizzle + Postgres (`settings`, `audit_log`), theme architecture (contracts, registry, slots, overrides with CSS-injection-safe validation, Super-Admin-only service with audit) + Bosla theme home page, permissions map, GitHub CI · files: src/**, tests/**, .github/workflows/ci.yml, AGENTS.md, CLAUDE.md, README.md · checks: lint ✓ format ✓ typecheck ✓ unit ✓ (10) integration ✓ (5, real Postgres) build ✓ e2e ✓ (10: 375px + 1280px) · browser check at 375px and desktop, no console errors · notes: footer year is fixed at 2026 for now; theme fonts option only loads Alexandria/Tajawal until S9.5
- 2026-11-10 · Claude (Opus 5.5) · S0 closed: name نتعلم, direction C, multi-theme system planned and approved (THEME_SYSTEM_PLAN.md), no Ghaymah until launch · files: docs/* · checks: n/a (docs only)
- 2026-11-10 · Claude (Opus 5.5) · Discovery interview (9 rounds) + Sprint 0 docs: requirements, technical decisions (stack, architecture, ERD, folders, cost), status + name shortlist · files: docs/* · checks: n/a (docs only) · notes: Ghaymah pricing read from the owner's account (read-only); domain availability not checked
