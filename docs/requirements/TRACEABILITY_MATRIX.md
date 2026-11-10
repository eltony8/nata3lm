# Traceability matrix

> **للمالك:** الجدول ده بيربط كل متطلب بالقاعدة والقصة اللي جاي منها، وبالتصميم اللي بيوصفه، وبالاختبار اللي بيتأكد منه. كلمة "covered" معناها إن فيه اختبار آلي بيتشغّل فعلًا. الربط لوحده مش دليل.

Version 1.0 · 2026-11-10 · IDs from `REQUIREMENTS.md`.
Coverage: **covered** = an automated test exercises it · **partial** = some acceptance criteria tested · **none** = not built or not tested yet.

## Built or in review

| Requirement                        | Rules / stories    | Design                                             | Tests                                                                                                 | Coverage                                             |
| ---------------------------------- | ------------------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| FR-001, FR-002                     | US-001, AC-001–003 | `server/auth/auth.ts`, `seq-*` n/a                 | `integration/auth-accounts.test.ts` (sign-up, verify, blocked sign-in); `e2e/auth.spec.ts` #1 (PR #5) | covered                                              |
| FR-003                             | —                  | `auth.ts` reset                                    | `integration/auth-accounts.test.ts` (reset + sessions revoked); `e2e/auth.spec.ts` #4                 | covered                                              |
| FR-004                             | —                  | `auth.ts` Google                                   | none (needs OAuth client)                                                                             | **none**                                             |
| FR-005                             | —                  | `services/profiles.ts`                             | `integration/auth-accounts.test.ts` (profile rules); `e2e/auth.spec.ts` #1                            | covered                                              |
| FR-006, RULE-001                   | US-002, AC-004–005 | session hook in `auth.ts`, `services/users.ts`     | `integration/auth-accounts.test.ts` (3rd device refused, staff exempt); `e2e/auth.spec.ts` #3         | covered                                              |
| FR-007, FR-008, FR-009, RULE-002   | —                  | `services/users.ts`                                | `integration/auth-accounts.test.ts` (admin section); `e2e/auth.spec.ts` #5–6                          | covered                                              |
| FR-010                             | —                  | `i18n/*`, `auth/emails.ts`                         | `e2e/home.spec.ts` (AR/EN); `unit/accounts.test.ts` (email dir); integration (AR/EN emails)           | covered                                              |
| RULE-003                           | —                  | `services/users.ts` `initialRoles`                 | `unit/accounts.test.ts`; integration                                                                  | covered                                              |
| FR-020                             | —                  | `services/catalog-admin.ts`                        | `integration/catalog.test.ts` (catalog admin)                                                         | partial (UI T-004 pending)                           |
| FR-021, FR-022, RULE-016, RULE-021 | —                  | `services/courses.ts`                              | `integration/catalog.test.ts`; `unit/courses.test.ts`                                                 | covered (backend)                                    |
| FR-023, FR-024, RULE-014           | US-005, AC-011–013 | `seq-course-publish.mmd`                           | `integration/catalog.test.ts` (review section)                                                        | partial (AC-013 cache refresh not tested end-to-end) |
| FR-025, RULE-015                   | —                  | `services/courses.ts` staff                        | `integration/catalog.test.ts` (staff section)                                                         | covered (backend)                                    |
| FR-026–FR-028                      | —                  | `services/catalog-public.ts`, `loaders/catalog.ts` | `integration/catalog.test.ts` (public reads, search)                                                  | partial (UI T-003 in progress)                       |
| FR-120, RULE-020                   | US-009, AC-020     | `THEME_SYSTEM_PLAN.md`, `src/themes/*`             | `unit/themes.test.ts`; `integration/themes-service.test.ts`; `e2e/home.spec.ts`                       | partial (no UI to switch yet: S9.5)                  |
| FR-130                             | —                  | `themes/bosla/*`                                   | `e2e/home.spec.ts`                                                                                    | covered                                              |
| FR-131                             | —                  | `content/pages/*` (PR #2)                          | `unit/info-pages.test.ts`; `e2e/info-pages.spec.ts`                                                   | covered                                              |
| RULE-017, RULE-018                 | —                  | ADR-002, all services                              | integration tests assert audit rows for themes, users, profiles                                       | partial (asserted on a subset of actions)            |
| NFR-001, NFR-002, NFR-004          | —                  | ADR-008                                            | `load/public-pages.js`, `load/auth.js`, `load/rate-limit.js` (CI runs pages + rate-limit)             | covered                                              |
| NFR-011                            | —                  | —                                                  | Playwright mobile project, `expectNoHorizontalScroll`                                                 | covered for built pages                              |
| NFR-013                            | —                  | `themes/resolve.ts`                                | code path only, no failing-DB test                                                                    | **none**                                             |
| NFR-015                            | —                  | `.github/workflows/ci.yml`                         | CI runs                                                                                               | covered                                              |

## Planned (no design detail beyond the domain model yet)

| Requirement                 | Rules / stories    | Design                                                                      | Test to write                                                                                 | Sprint       |
| --------------------------- | ------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------ |
| FR-040–FR-046               | RULE-012, US-008   | ADR-009, DOMAIN_MODEL §2 Content                                            | integration: signed URL access; E2E: free preview signed out (AC-019)                         | S4           |
| FR-060–FR-066, FR-074       | US-004             | `erd-commerce.mmd`, `seq-bank-transfer.mmd`                                 | integration: order snapshot, receipt approval; E2E: transfer flow (AC-009–010)                | S5           |
| FR-067, RULE-005–007        | US-003             | `state-installment.mmd`, `state-enrollment.mmd`, `seq-installment-lock.mmd` | unit: schedule split (AC-006, rounding); integration: lock/unlock job idempotent (AC-007–008) | S6           |
| FR-068–FR-070, RULE-009–010 | —                  | DOMAIN_MODEL §2, INV-6                                                      | integration: coupon race, attribution window, referral credit                                 | S6           |
| FR-071, RULE-011            | US-007             | `state-enrollment.mmd`                                                      | integration: eligibility, ledger reversal (AC-017–018)                                        | S6           |
| FR-072, RULE-008            | —                  | ADR-011, INV-3, INV-4                                                       | integration: shares on net amount, append-only                                                | S6           |
| FR-073                      | —                  | ADR-012                                                                     | integration with Moyasar test mode, webhook signature                                         | S6           |
| FR-080–FR-083, RULE-023     | US-006             | `seq-timed-exam.mmd`, INV-8, INV-9                                          | integration: no answers in payload (AC-015), deadline (AC-016)                                | S7–S8        |
| FR-090–FR-094, RULE-013     | —                  | DOMAIN_MODEL §2 Engagement                                                  | integration + E2E                                                                             | S9           |
| FR-100–FR-109               | —                  | ARCHITECTURE §4                                                             | integration on report queries                                                                 | S10          |
| FR-029                      | RULE-004, RULE-005 | `courses.termEndsAt` (built); `INSTALLMENT_DATE` in `erd-commerce.mmd`      | integration: term expiry and fixed dates                                                      | S5–S6        |
| FR-084, FR-095              | —                  | —                                                                           | Phase 2                                                                                       | P2           |
| FR-121                      | —                  | `THEME_SYSTEM_PLAN.md`                                                      | E2E per theme × page type                                                                     | S9.5         |
| FR-011, RULE-019            | —                  | DOMAIN_MODEL §5                                                             | integration: personal data erased, payments kept                                              | S10          |
| NFR-003, NFR-010            | —                  | —                                                                           | Lighthouse + axe in CI                                                                        | S11          |
| NFR-006–NFR-008             | —                  | ARCHITECTURE §4                                                             | integration + security review                                                                 | S4–S11       |
| NFR-012                     | —                  | ADR-013                                                                     | restore drill                                                                                 | S11          |
| NFR-016                     | —                  | ADR-009, ADR-013                                                            | monthly bill check                                                                            | S11          |
| BR-001–BR-008               | —                  | —                                                                           | business measures, not automated tests                                                        | after launch |

## Gaps found

| #   | Gap                                                      | Severity | Action                                                        |
| --- | -------------------------------------------------------- | -------- | ------------------------------------------------------------- |
| G-1 | FR-004 Google sign-in never tested                       | Medium   | Test once the owner creates an OAuth client (OQ-5)            |
| G-2 | NFR-013 DB-down behavior has no test                     | Low      | Add an integration test with an unreachable DB URL (S4)       |
| G-3 | AC-013 cache refresh after publish not tested end-to-end | Low      | Covered by T-004 E2E (course appears after approval)          |
| G-4 | Audit rows asserted only for some actions                | Medium   | Add an audit assertion helper used by every service test (S4) |
