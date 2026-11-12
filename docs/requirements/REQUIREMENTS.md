# Nata3lm: Requirements Specification

Status: **Approved** by the owner on 2026-11-10 (Phases 1–4 approved explicitly; Phases 5–8 pre-approved by the owner) · Version 1.0

> **للمالك:** دي المتطلبات المعتمدة. كل متطلب ليه ID ثابت، وأولوية، وحالته في الكود. أي تغيير هنا لازم يمر بتحليل أثر وموافقتك الأول.

**Legend**

- Priority: **M** = Must (MVP), **S** = Should (MVP if time allows), **C** = Could, **P2/P3** = later phase.
- Status: ✅ built and merged · 🔵 built, in an open PR · ⬜ planned · ⏸ later phase.
- _Approved default_ = a value suggested by Claude and approved by the owner on 2026-11-10.

---

## 1. Business requirements

| ID     | Requirement                                                                                                                                 | Measure (Q1: targets to be set by owner)                                                           |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| BR-001 | Sell access to explanations of specific Saudi university subjects (starting with CS/IT) and Qudurat/Tahsili preparation.                    | Paying students per term: target TBD (Q1)                                                          |
| BR-002 | Each lesson combines video with an interactive written explanation and exam-style practice.                                                 | Share of published lessons that have video + written body + check: target _approved default_ ≥ 80% |
| BR-003 | Let the owner add teachers, assistants and marketers, and pay them a share of the revenue they generate.                                    | Every paid order produces correct ledger entries (verified by tests)                               |
| BR-004 | Accept payment without a Saudi legal entity at launch (bank transfer, codes, manual), and switch an online gateway on later without rework. | Gateway enabled by configuration only                                                              |
| BR-005 | Protect paid content from account sharing and casual leaking.                                                                               | Max 2 student devices; watermarks on files                                                         |
| BR-006 | Run under USD 100/month infrastructure in year 1 for < 500 students.                                                                        | Monthly bill (measured at launch)                                                                  |
| BR-007 | Be maintainable by the owner with AI agents.                                                                                                | Every change passes the automated check suite in CI                                                |
| BR-008 | Let the owner try different visual themes and switch the whole site's look without developer work.                                          | Theme switch from admin, no deploy                                                                 |

---

## 2. Business rules

| ID       | Rule                                                                                                                                                                                                                                                          | Source             | Status       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------ |
| RULE-001 | A student account may have at most **2 active sessions (devices)**. A 3rd sign-in is refused with `DEVICE_LIMIT`. Staff roles are exempt.                                                                                                                     | Discovery R4       | 🔵           |
| RULE-002 | Admins (assistant or super) can sign a user out everywhere ("reset devices").                                                                                                                                                                                 | Discovery R4       | 🔵           |
| RULE-003 | Every new account gets the `student` role. Emails listed in configuration also get `super_admin`.                                                                                                                                                             | Build decision     | 🔵           |
| RULE-004 | A **term subject** gives access until the subject's term end date **+ 14 days** (grace configurable).                                                                                                                                                         | Phase 1 rule 4     | ⬜           |
| RULE-005 | A subject can be bought in **3 installments with fixed due dates set per subject** by an admin.                                                                                                                                                               | Phase 1 rule 1     | ⬜           |
| RULE-006 | Buying after one or more installment dates have passed: the full price is **split equally over the dates that haven't passed**; the earliest of those shares is due at purchase, the others on their dates. If no dates remain, only full payment is offered. | Phase 1 rule 1, A4 | ⬜           |
| RULE-007 | If an installment is unpaid **3 days** (configurable) after its due date, the **whole subject locks** for that student. Paying the installment (approved) or an admin unlock reopens it. Reminders go out 3 days and 1 day before the due date.               | Phase 1 rule 2     | ⬜           |
| RULE-008 | Teacher earnings = teacher's share % × **net amount actually paid** (after coupon, referral discount, marketer commission and gateway fee). For installments, earnings accrue per paid installment.                                                           | Phase 1 rule 3     | ⬜           |
| RULE-009 | Marketer commission = marketer's % (set per marketer by the owner, no default) × amount paid after discounts. Attribution lasts **30 days** from the referral link visit (_approved default_).                                                                | Discovery, A2      | ⬜           |
| RULE-010 | Referral: the new student gets **10%** off their first purchase; the referrer gets **10%** of that payment as **platform credit** (not withdrawable), usable on future purchases. Both % configurable.                                                        | Phase 1 rule 5     | ⬜           |
| RULE-011 | Refund: requested within **7 days** of the first payment **and** less than **20%** of the content consumed; an admin approves. For installment plans only the amount paid so far is refunded. Approved refund revokes access and reverses ledger entries.     | Discovery, A3      | ⬜           |
| RULE-012 | Free-preview lessons are viewable **without signing in**; the lesson check and saving progress require sign-in.                                                                                                                                               | Phase 1 rule 6     | ⬜           |
| RULE-013 | Lesson questions are visible to **all students enrolled** in the course; course teachers/assistants can hide a question.                                                                                                                                      | Phase 1 rule 7     | ⬜           |
| RULE-014 | Course lifecycle: `draft → in_review → published → archived → draft`. A course's teacher edits only drafts; admins edit at any time; units/lessons can't be deleted from a published course. Requesting changes needs a note.                                 | Build decision S3  | 🔵           |
| RULE-015 | Only a super admin sets or sees revenue shares and payouts.                                                                                                                                                                                                   | Discovery          | 🔵 (shares)  |
| RULE-016 | Course teachers must hold the platform `teacher` role.                                                                                                                                                                                                        | Build decision S3  | 🔵           |
| RULE-017 | Money is stored in **halalas** (integer); percentages in **basis points**.                                                                                                                                                                                    | TD                 | 🔵           |
| RULE-018 | Every change to settings, roles, courses, orders, payments, enrollments and ledger writes an **audit log** row in the same transaction.                                                                                                                       | TD                 | 🔵 (so far)  |
| RULE-019 | A deleted account's personal data is erased; its payment records are kept without personal identifiers.                                                                                                                                                       | A1                 | 🔵           |
| RULE-020 | Only a super admin can change the active theme and theme customizations.                                                                                                                                                                                      | Theme plan         | ✅ (service) |
| RULE-021 | Course group links must be WhatsApp or Telegram invite links.                                                                                                                                                                                                 | Build decision S3  | 🔵           |
| RULE-022 | Activation codes are single-use, tied to one product, may expire, and are stored hashed.                                                                                                                                                                      | Requirements       | ⬜           |
| RULE-023 | Timed exams are graded on the server; the deadline is enforced by the server; answers never reach the browser before submission.                                                                                                                              | Requirements       | ⬜           |

---

## 3. Functional requirements

### 3.1 Accounts and access (S2)

| ID     | Requirement                                                                                                                   | Pri | Status                            |
| ------ | ----------------------------------------------------------------------------------------------------------------------------- | --- | --------------------------------- |
| FR-001 | Visitors can sign up with name, email and password (8–128 chars).                                                             | M   | 🔵 backend · UI T-002             |
| FR-002 | Sign-in requires a verified email; the system emails a verification link on sign-up and on unverified sign-in.                | M   | 🔵                                |
| FR-003 | Users can reset a forgotten password by email link (valid 1 hour); resetting signs out all devices.                           | M   | 🔵                                |
| FR-004 | Users can sign in with Google when it's configured.                                                                           | M   | 🔵 (untested: needs OAuth client) |
| FR-005 | Students complete a profile: university + branch + major + level, or track + grade.                                           | M   | 🔵                                |
| FR-006 | Students see their active devices and sign one out.                                                                           | M   | 🔵                                |
| FR-007 | Admins list/search users and see roles, status, verified flag, device count.                                                  | M   | 🔵                                |
| FR-008 | Admins suspend and reactivate accounts; suspension signs the user out and blocks sign-in. Only a super admin suspends admins. | M   | 🔵                                |
| FR-009 | A super admin grants and revokes roles; can't remove their own super-admin role.                                              | M   | 🔵                                |
| FR-010 | Users choose the interface language (AR/EN); emails use the user's language.                                                  | M   | 🔵                                |
| FR-011 | Users can request account deletion (RULE-019).                                                                                | S   | 🔵 backend                        |
| FR-012 | Staff accounts can enable two-factor authentication.                                                                          | P2  | ⏸                                 |

### 3.2 Catalog and course management (S3)

| ID     | Requirement                                                                                                             | Pri | Status                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------- |
| FR-020 | Admins manage universities, branches and tracks (create, edit, deactivate).                                             | M   | 🔵 · UI T-004                               |
| FR-021 | Teachers and admins create courses of kind university subject (with optional branch scope), track course, or general.   | M   | 🔵                                          |
| FR-022 | Course editors manage units and lessons (add, rename, delete, reorder, move between units, free-preview flag, minutes). | M   | 🔵                                          |
| FR-023 | A teacher submits a draft for review with a note; an admin approves (publishes) or requests changes with a note.        | M   | 🔵                                          |
| FR-024 | Admins archive a course and restore it to draft.                                                                        | M   | 🔵                                          |
| FR-025 | Admins assign course staff (teacher/assistant); a super admin sets teacher revenue share.                               | M   | 🔵                                          |
| FR-026 | Visitors browse universities → (branch filter) → subjects, and tracks → courses.                                        | M   | 🔵 backend · UI T-003                       |
| FR-027 | Visitors open a course landing page: summary, teachers, outline, free-preview badges, totals, prices (S5).              | M   | 🔵 backend · UI T-003                       |
| FR-028 | Visitors search courses by title or code.                                                                               | M   | 🔵                                          |
| FR-029 | Admins set a course's term end date (RULE-004) and installment due dates (RULE-005).                                    | M   | ⬜ (term date exists; installment dates S6) |

### 3.3 Lessons and content (S4)

| ID     | Requirement                                                                                                                            | Pri | Status |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------- | --- | ------ |
| FR-040 | Each lesson has one video source: YouTube, Google Drive, or hosted (signed, expiring URL).                                             | M   | ⬜     |
| FR-041 | Editors write the lesson body in a block editor (text, headings, code, math, images, callout, tabs, steps, check, visualization, lab). | M   | ⬜     |
| FR-042 | Editors import MDX/HTML (from the AI lecture prompt) into a lesson.                                                                    | M   | ⬜     |
| FR-043 | The 15 existing visualizations and the lab workspaces are available as blocks.                                                         | M   | ⬜     |
| FR-044 | Editors attach files; per file: downloadable or view-only. Both are watermarked with the student's email and date.                     | M   | ⬜     |
| FR-045 | Teachers propose edits to published lessons as revisions; an admin approves them.                                                      | S   | ⬜     |
| FR-046 | Enrolled students (and anyone for free previews, RULE-012) open the lesson player: video, body, attachments, Q&A, previous/next.       | M   | ⬜     |

### 3.4 Commerce (S5–S6)

| ID     | Requirement                                                                                                                  | Pri                  | Status |
| ------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------ |
| FR-060 | Admins define products: term subject, lifetime course, single lesson, bundle; with price and optional old price.             | M                    | ⬜     |
| FR-061 | Students check out a product with full payment or installments (when allowed), applying a coupon, referral or marketer code. | M                    | ⬜     |
| FR-062 | Bank transfer: the student sees bank details, uploads a receipt; the order waits for admin approval.                         | M                    | ⬜     |
| FR-063 | Admins approve or reject receipts (with reason); approval activates the enrollment and notifies the student.                 | M                    | ⬜     |
| FR-064 | Admins generate activation-code batches for a product, export them as CSV, and see redemption status.                        | M                    | ⬜     |
| FR-065 | Students redeem an activation code to get access.                                                                            | M                    | ⬜     |
| FR-066 | Admins activate a product for a student manually (with a reason).                                                            | M                    | ⬜     |
| FR-067 | Installment plans follow RULE-005/006/007, including reminders, automatic lock and admin unlock/extend.                      | M                    | ⬜     |
| FR-068 | Coupons: % or fixed, validity window, total and per-user limits, product scope.                                              | M                    | ⬜     |
| FR-069 | Referral codes and credit per RULE-010.                                                                                      | M                    | ⬜     |
| FR-070 | Marketer codes/links with attribution and commission per RULE-009.                                                           | M                    | ⬜     |
| FR-071 | Refund requests and admin decisions per RULE-011.                                                                            | M                    | ⬜     |
| FR-072 | Earnings ledger per teacher and marketer; super admin records payouts; balances update.                                      | M                    | ⬜     |
| FR-073 | Online card payment through Moyasar behind a provider interface; works in test mode in R1.                                   | M (code) / P2 (live) | ⬜     |
| FR-074 | Students see their orders, installments (due, paid, overdue), receipts and refund status.                                    | M                    | ⬜     |

### 3.5 Assessment (S7–S8)

| ID     | Requirement                                                                                                    | Pri | Status |
| ------ | -------------------------------------------------------------------------------------------------------------- | --- | ------ |
| FR-080 | Auto-graded quizzes with 6 question types; English prompt, Arabic meaning, Arabic explanation.                 | M   | ⬜     |
| FR-081 | Timed exams per RULE-023: time limit, attempt limit, open/close window, autosave, auto-submit, results policy. | M   | ⬜     |
| FR-082 | File assignments: students upload before a deadline; teachers grade with score and feedback.                   | M   | ⬜     |
| FR-083 | Auto-checked coding labs (Python, JS, SQL in browser workers; circuit; data structures; trace).                | M   | ⬜     |
| FR-084 | Question banks with random selection per attempt.                                                              | P2  | ⏸      |

### 3.6 Engagement (S9)

| ID     | Requirement                                                                                                                                                                                                           | Pri | Status     |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---------- |
| FR-090 | Progress per lesson and course (video %, read %, checks) and "continue where you left off".                                                                                                                           | M   | 🔵 backend |
| FR-091 | Watch history and favorites.                                                                                                                                                                                          | M   | 🔵 backend |
| FR-092 | Lesson Q&A per RULE-013; teachers/assistants answer; unanswered questions appear in their inbox.                                                                                                                      | M   | 🔵 backend |
| FR-093 | Notifications in-app, by email and by PWA push for: new lesson, installment due/overdue, lock/unlock, receipt decision, assignment graded, answer to my question, exam opens. Users can turn email/push off per type. | M   | 🔵 backend |
| FR-094 | Course group link shown to enrolled students.                                                                                                                                                                         | M   | 🔵 (field) |
| FR-095 | Certificates with verification link.                                                                                                                                                                                  | P2  | ⏸          |

### 3.7 Administration and analytics (S10)

| ID     | Requirement                                                                                           | Pri | Status     |
| ------ | ----------------------------------------------------------------------------------------------------- | --- | ---------- |
| FR-100 | Revenue and sales report by course, period, method, coupon, marketer.                                 | M   | 🔵 backend |
| FR-101 | Teacher and marketer earnings and payout reports.                                                     | M   | 🔵 backend |
| FR-102 | Student progress report per course (completion, average scores, most-missed questions).               | M   | 🔵 backend |
| FR-103 | Video views report (most watched, drop-off points).                                                   | M   | 🔵 backend |
| FR-104 | Students by university / branch / subject report.                                                     | M   | 🔵 backend |
| FR-105 | Overdue installments list with lock/unlock.                                                           | M   | ⬜         |
| FR-106 | Broadcast notification to all, a course, or a university.                                             | M   | 🔵 backend |
| FR-107 | Settings screen: grace days, term grace, refund window and %, device limit, referral %, bank details. | M   | ⬜         |
| FR-108 | Audit log viewer (filter by actor, entity, action).                                                   | S   | 🔵 backend |
| FR-109 | Cookieless web analytics (Umami).                                                                     | M   | ⬜         |

### 3.8 Themes (S1, S9.5)

| ID     | Requirement                                                                                                                                                            | Pri | Status     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ---------- |
| FR-120 | The active theme and its overrides are stored centrally and apply to every page for every user.                                                                        | M   | ✅         |
| FR-121 | Theme Studio: 10 themes with real screenshots, preview with real data, customize (colors, font, radius, button/header/footer/card style, light/dark), activate, reset. | M   | 🔵 backend |

### 3.9 Public pages

| ID     | Requirement                                               | Pri | Status                           |
| ------ | --------------------------------------------------------- | --- | -------------------------------- |
| FR-130 | Home page with tracks and featured courses.               | M   | ✅ (featured courses with T-003) |
| FR-131 | About, FAQ, Terms, Privacy, Refund policy pages in AR/EN. | M   | 🔵 PR #2                         |

---

## 4. Non-functional requirements

| ID      | Category (ISO 25010) | Requirement                                                                                                   | Target                                             | Verified by                                    | Status             |
| ------- | -------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------- | ------------------ |
| NFR-001 | Performance          | Public pages under load                                                                                       | p95 < 400 ms at 50 concurrent visitors, 0% errors  | k6 `public-pages.js` in CI                     | ✅ measured 47 ms  |
| NFR-002 | Performance          | Sign-in under load                                                                                            | p95 < 1.5 s at 20 concurrent sign-ins, < 1% errors | k6 `auth.js`                                   | ✅ measured 861 ms |
| NFR-003 | Performance          | Lighthouse mobile on public pages                                                                             | ≥ 90 in all four categories (_approved default_)   | Lighthouse before launch                       | ⬜                 |
| NFR-004 | Security             | Brute-force protection on auth endpoints                                                                      | Rapid attempts get HTTP 429                        | k6 `rate-limit.js` in CI                       | ✅                 |
| NFR-005 | Security             | Authorization enforced in services for every action                                                           | 100% of service mutations check capability         | Integration tests per service                  | 🔵 so far          |
| NFR-006 | Security             | Paid files and videos only through signed URLs expiring in ≤ 10 min (_approved default_)                      | —                                                  | Integration test                               | ⬜                 |
| NFR-007 | Security             | Uploads: type allow-list, size limit (receipts 5 MB, assignments 20 MB, attachments 50 MB _approved default_) | —                                                  | Tests                                          | ⬜                 |
| NFR-008 | Security             | No secrets in the client bundle; strict CSP; webhooks verified by signature                                   | —                                                  | Review + test                                  | ⬜                 |
| NFR-009 | Privacy              | Collect only the profile fields in FR-005; no third-party trackers in R1; privacy policy published            | —                                                  | Review                                         | 🔵                 |
| NFR-010 | Accessibility        | WCAG 2.1 AA: keyboard, focus visible, ≥ 44 px targets, 4.5:1 contrast                                         | —                                                  | Playwright + axe (_approved default_) + manual | 🟡 partial         |
| NFR-011 | Usability            | Every page works at 375 px with no horizontal scroll, RTL and LTR                                             | —                                                  | Playwright (mobile project)                    | ✅ for built pages |
| NFR-012 | Reliability          | Daily database backup, restore tested before launch                                                           | RPO ≤ 24 h, RTO ≤ 4 h (_approved default_)         | Restore drill                                  | ⬜                 |
| NFR-013 | Reliability          | The site renders with the default theme if the DB is unreachable                                              | —                                                  | Code + test                                    | ✅                 |
| NFR-014 | Auditability         | RULE-018 for every sensitive change                                                                           | —                                                  | Integration tests                              | 🔵                 |
| NFR-015 | Maintainability      | Every PR passes lint, format, typecheck, unit, integration, build, E2E, k6 in CI                              | —                                                  | GitHub Actions                                 | ✅                 |
| NFR-016 | Cost                 | Infrastructure < USD 100/month at < 500 students                                                              | —                                                  | Monthly bill                                   | ⬜                 |
| NFR-017 | Portability          | Standard Postgres + S3 API + Docker image; no provider lock-in                                                | —                                                  | Review                                         | ✅                 |
| NFR-018 | Localization         | All UI strings in AR/EN dictionaries with identical keys                                                      | —                                                  | Unit test (_approved default_)                 | 🟡                 |

---

## 5. Key user stories with acceptance criteria

**US-001 Sign up and verify** (FR-001, FR-002)

- AC-001: Given a new email, when I sign up, then I see "check your email" and an email in my language arrives with a link.
- AC-002: Given I didn't verify, when I sign in, then I'm refused with a "verify your email" message and can resend the link.
- AC-003: Given I open the link, then I'm signed in and land on my dashboard.

**US-002 Device limit** (RULE-001, FR-006)

- AC-004: Given I'm signed in on 2 devices, when I sign in on a third, then I see the device-limit message and am not signed in.
- AC-005: When I sign one device out from "My devices", then I can sign in on the third.

**US-003 Buy a term subject in installments** (FR-061, FR-067, RULE-005/006/007)

- AC-006: Given a subject with dates D1 < D2 < D3, D1 has passed and D2 hasn't, when I choose installments, then I see 2 equal payments: the D2 share due **now** and the D3 share due on D3.
- AC-007: Given installment 2 is unpaid 3 days after its date, then the subject is locked for me and I see why and how to pay.
- AC-008: When my payment for it is approved, then the subject unlocks immediately and I'm notified.

**US-004 Pay by bank transfer** (FR-062, FR-063)

- AC-009: When I upload a receipt (image/PDF ≤ 5 MB), then my order shows "under review".
- AC-010: When an admin approves, then I get access and a notification; when rejected, I see the reason and can upload again.

**US-005 Teacher publishes a course** (FR-021–FR-023, RULE-014)

- AC-011: Given an empty draft, submitting is refused with "add at least one lesson".
- AC-012: After submitting, the teacher can't edit until an admin requests changes or approves.
- AC-013: After approval, the course appears in the public catalog within one request (cache refreshed).

**US-006 Timed exam** (FR-081, RULE-023)

- AC-014: The exam can't be opened outside its window or after the attempt limit.
- AC-015: The response that delivers questions contains no answers.
- AC-016: Answers sent after the server deadline are not accepted; the attempt is auto-submitted with what was saved.

**US-007 Refund** (FR-071, RULE-011)

- AC-017: Given 3 days since first payment and 10% consumed, I can request a refund; given 25% consumed, the button explains why I can't.
- AC-018: When approved, access is revoked and the teacher's and marketer's ledger entries for that order are reversed.

**US-008 Free preview** (RULE-012)

- AC-019: A signed-out visitor can play a free-preview lesson; answering its check asks them to sign in.

**US-009 Theme switch** (FR-120, RULE-020)

- AC-020: When a super admin activates a theme, then every user sees it on the next request; non-super-admins get 403 on the action.

---

## 6. Contradictions found and their resolution

| #   | Where                             | Issue                                               | Resolution                       |
| --- | --------------------------------- | --------------------------------------------------- | -------------------------------- |
| X-1 | `PROJECT_REQUIREMENTS.md` flow F2 | Installment due dates relative to purchase          | Replace with RULE-005/006/007    |
| X-2 | `PROJECT_REQUIREMENTS.md` §2.5    | "Installments … after a grace period" with no value | RULE-007 (3 days, configurable)  |
| X-3 | Requirements §2.6                 | Teacher share basis not defined                     | RULE-008                         |
| X-4 | Requirements §2.5 referral        | Reward undefined                                    | RULE-010                         |
| X-5 | Built S3 code                     | Teachers can't edit published lessons yet           | FR-045 (revisions, S4) closes it |

## 7. Still open

- Q1 Year-1 targets (BR-001 measure).
- Q2 Hosted video provider (FR-040), decided in Phase 4 after measuring bandwidth cost.
- Q3 Saudi freelance license timing (FR-073 live).
- The values marked _approved default_ (NFR-003, -006, -007, -012, RULE-009 attribution window) were approved on 2026-11-10.
