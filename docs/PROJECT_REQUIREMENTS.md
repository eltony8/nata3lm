# PROJECT_REQUIREMENTS

> **Superseded (2026-11-10):** the approved requirements are in [`requirements/REQUIREMENTS.md`](requirements/REQUIREMENTS.md). This file is kept for history; don't update it.

> **For the owner:** this file lists everything the platform has to do, which roles exist and what each one can do, the site map, and the flows a student, teacher or admin goes through. Any change to the requirements is written here first.
> Platform name: **نتعلم — Nata3lm** (approved 2026-11-10). Repo folder: `edu-platform`.

_Source: discovery interview with the owner, 2026-11-10 (9 rounds). Last updated: 2026-11-10._

---

## 1. Product summary

An Arabic-first (Arabic + English UI) learning platform for **Saudi students**:

- **University students**, starting with CS/IT subjects tied to specific universities, campuses (branches) and terms.
- **High-school students** preparing for **Qudurat** and **Tahsili**.

Each lesson combines **video** with an **interactive written explanation** (visualizations, inline checks, code labs). The platform sells access per term, per lifetime course, per lecture, or as bundles. A full subject can also be paid in **installments that the platform manages itself**.

The platform is run by the owner (Super Admin) together with teachers and assistants he adds. Teachers earn a **revenue share**. Marketers earn a **commission** through their own codes. It is not an open marketplace.

**Problem it solves.** Students need explanations of _their own_ university lectures in plain Egyptian/Arabic. Exam-style English questions should come with Arabic explanations, and the practice should check itself. Generic course sites don't follow the university syllabus, and they don't combine video, interactive reading and auto-checked practice.

**Differentiators**

1. The content is mapped to the student's university, branch and term subject.
2. Interactive written lessons (15 visualizations and coding labs, ported from the existing site) sit next to the video.
3. Exam-style English questions with an Arabic meaning and Arabic explanation.
4. Flexible payment options, including platform-managed installments.

**Year-1 targets.** Fewer than 500 students, an infrastructure budget under $100/month, and no fixed deadline (quality first). Maintained by the owner + AI agents.

---

## 2. Features by release

Legend: **R1** = first release (MVP), **P2** = Phase 2, **P3** = Phase 3.

### 2.1 Accounts and identity

| Feature                                                                                                                          | Release |
| -------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Sign up / sign in with email + password, email verification, password reset                                                      | R1      |
| Google Sign-in                                                                                                                   | R1      |
| Student profile: name, stage (university / high school); university, branch, major and level; or Qudurat/Tahsili track and grade | R1      |
| Max **2 active devices** per student. A 3rd device is blocked with a clear message; admin can reset devices                      | R1      |
| Language switch AR/EN (RTL/LTR), saved per user                                                                                  | R1      |
| Phone/WhatsApp OTP login                                                                                                         | P2      |
| Two-factor auth for staff accounts                                                                                               | P2      |

### 2.2 Catalog and content

| Feature                                                                                                                                   | Release |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Catalog: **University → Branch → Subject (course)**, and **Track (Qudurat / Tahsili) → Course**                                           | R1      |
| Course → Units → Lessons (ordered), lesson status (draft / published)                                                                     | R1      |
| Lesson video with a source per lesson: **YouTube**, **Google Drive**, or **hosted** (our storage, signed URLs)                            | R1      |
| Interactive written body: **block editor** (text, headings, code, math, images, callout, tabs, steps, quiz/check, visualization, lab)     | R1      |
| **Import raw MDX/HTML** (AI-generated lessons) into a lesson                                                                              | R1      |
| Port the existing **15 visualizations** and the **lab workspaces** as editor blocks                                                       | R1      |
| Attachments (PDF/PPT/images): the teacher picks **downloadable** or **view-only** per file; both are watermarked with the student's email | R1      |
| Free preview lessons (open to everyone, used for marketing)                                                                               | R1      |
| Teacher workflow: **draft → submit for review → owner reviews, prices, publishes**                                                        | R1      |
| Scheduled release of lessons (drip by date)                                                                                               | P2      |
| DRM for hosted video                                                                                                                      | P3      |

### 2.3 Learning experience (student)

| Feature                                                                                                                             | Release |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Dashboard: my courses, continue where I left off, upcoming installments, exams due                                                  | R1      |
| Lesson player: video + written body + attachments + Q&A + next/previous                                                             | R1      |
| Progress per lesson and course (video watched %, sections read, checks passed)                                                      | R1      |
| Watch history, favorites                                                                                                            | R1      |
| Q&A under each lesson (teachers/assistants answer) + optional course group link (WhatsApp/Telegram)                                 | R1      |
| Notifications: **in-app bell, email, PWA push** (new lesson, installment due, assignment graded, answer to my question, exam opens) | R1      |
| PWA install (home-screen app)                                                                                                       | R1      |
| Certificates with a verification link                                                                                               | P2      |
| Exam review mode (collect my wrong answers across a subject)                                                                        | P2      |
| Native mobile apps                                                                                                                  | P3      |

### 2.4 Assessment

| Feature                                                                                                                                          | Release |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Auto-graded quizzes (6 types: single, multiple, true/false, ordering, matching, fill-in), English prompt + Arabic meaning + Arabic explanation   | R1      |
| **Timed exams**: time limit, attempt limit, open/close window, graded **on the server**, answers are never sent to the browser before submission | R1      |
| **File assignments**: student uploads (PDF/image/code), teacher grades with a score and feedback                                                 | R1      |
| **Auto-checked coding labs** (Python/JS/SQL in Web Workers, circuit, data structures, trace)                                                     | R1      |
| Question bank and random question selection per attempt                                                                                          | P2      |
| Plagiarism checks on assignments                                                                                                                 | P3      |

### 2.5 Commerce

| Feature                                                                                                                                                                                                          | Release                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Product types: **subject per term** (access until the term end date), **lifetime course**, **single lecture/part**, **bundle**                                                                                   | R1                                |
| **Installments**: e.g. 3 parts with due dates. A missed due date (after a grace period) **locks the whole subject**; paying reopens it, or the admin unlocks it manually. Reminders are sent before the due date | R1                                |
| Payment methods: **bank transfer + receipt upload** (admin approves), **activation codes**, **admin manual activation**                                                                                          | R1                                |
| Online gateway (Moyasar: mada, Apple Pay, STC Pay, cards) built behind a provider interface and tested in test mode. Goes **live once the legal entity exists**                                                  | R1 (code) / P2 (live)             |
| Coupons: % or fixed amount, validity dates, usage limits, per-product scope                                                                                                                                      | R1                                |
| Bundles (several courses at one price)                                                                                                                                                                           | R1                                |
| Referral codes (student invites a friend; both get a reward)                                                                                                                                                     | R1                                |
| **Marketer codes/links** with a commission % (and an optional student discount)                                                                                                                                  | R1                                |
| Refunds: request within **7 days** if **< 20%** consumed (configurable); admin approves; ledger entries are reversed                                                                                             | R1                                |
| VAT invoices (ZATCA e-invoicing)                                                                                                                                                                                 | P2 (when there is a legal entity) |
| Tabby / Tamara BNPL                                                                                                                                                                                              | P2                                |
| Monthly/annual all-access subscription                                                                                                                                                                           | P3                                |

### 2.6 Teachers and marketers

| Feature                                                                                                                   | Release |
| ------------------------------------------------------------------------------------------------------------------------- | ------- |
| Teacher dashboard: my courses (drafts, in review, published), editor, students, submissions to grade, Q&A inbox, earnings | R1      |
| Revenue share per teacher per course (set by the owner) → earnings ledger                                                 | R1      |
| Marketer dashboard: my code/link, clicks → sales, commission balance, payouts                                             | R1      |
| Payouts are **recorded manually** by the owner (amount, method, reference); the balance updates                           | R1      |
| Teachers set their own prices (within owner limits)                                                                       | P2      |
| Automatic split payouts                                                                                                   | P3      |

### 2.7 Administration

| Feature                                                                                                                                                                                                      | Release |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| Users: search, view, suspend, change role, reset devices, grant/revoke access                                                                                                                                | R1      |
| Catalog management: universities, branches, tracks, courses, review queue, publish                                                                                                                           | R1      |
| Pricing and products, bundles, coupons, activation code batches (generate, export CSV, track)                                                                                                                | R1      |
| Payments inbox: approve or reject bank-transfer receipts                                                                                                                                                     | R1      |
| Installments: overdue list, lock/unlock, extend a due date                                                                                                                                                   | R1      |
| Refund requests, payouts, earnings                                                                                                                                                                           | R1      |
| Broadcast notification (all / per course / per university)                                                                                                                                                   | R1      |
| **Reports**: revenue & sales (by course, period, method, coupon, marketer), teacher & marketer earnings, student progress, video views, **students per university / branch / subject**, overdue installments | R1      |
| Settings: grace days, refund window and %, device limit, bank account details shown to students                                                                                                              | R1      |
| Audit log of every sensitive action (who, what, when)                                                                                                                                                        | R1      |
| Cookieless web analytics (Umami)                                                                                                                                                                             | R1      |
| Ad pixels (Meta/TikTok/Snap) with cookie consent                                                                                                                                                             | P2      |
| Email campaigns / segments                                                                                                                                                                                   | P2      |

---

## 3. Roles and permissions

Roles are additive (a user can be a Teacher and a Marketer at the same time). Permissions are checked on the server in every service function; the UI hides what you can't do but is never the only check.

| Capability                                             | Student | Teacher              | Marketer | Assistant Admin | Super Admin |
| ------------------------------------------------------ | ------- | -------------------- | -------- | --------------- | ----------- |
| Browse catalog, free lessons                           | ✓       | ✓                    | ✓        | ✓               | ✓           |
| Learn enrolled courses, take exams, submit assignments | ✓       | ✓ (own preview)      | ✓        | ✓               | ✓           |
| Create/edit own course drafts, submit for review       |         | ✓                    |          | ✓               | ✓           |
| Edit **published** course content                      |         | own, needs re-review |          | ✓               | ✓           |
| Grade submissions, answer Q&A                          |         | own courses          |          | ✓               | ✓           |
| See own students' progress                             |         | own courses          |          | ✓               | ✓           |
| See own earnings                                       |         | ✓                    | ✓        |                 | ✓           |
| Approve courses, set prices, publish                   |         |                      |          | ✓               | ✓           |
| Approve bank transfers, manual activation, lock/unlock |         |                      |          | ✓               | ✓           |
| Coupons, codes, bundles                                |         |                      |          | ✓               | ✓           |
| Refunds, payouts, revenue-share %                      |         |                      |          |                 | ✓           |
| Manage staff roles, settings, audit log                |         |                      |          |                 | ✓           |
| Revenue reports                                        |         |                      |          | read-only       | ✓           |

Teacher assistants are teachers attached to a course with the **assistant** role: they can grade and answer Q&A for that course, but they can't edit content and don't see money.

---

## 4. Sitemap

All public pages exist in `/ar/...` (default) and `/en/...`.

```
Public
  /                         home: hero, tracks (University | Qudurat | Tahsili), featured courses, how it works, testimonials, FAQ
  /universities             list → /universities/[uni] → branches/subjects
  /tracks/[qudurat|tahsili] high-school tracks
  /courses/[slug]           course landing: syllabus, free preview lessons, teacher, price options, installment plan, FAQ
  /bundles/[slug]
  /r/[code]                 referral / marketer link → sets attribution, redirects to target
  /about /faq /contact /terms /privacy /refund-policy
  /auth/sign-in /auth/sign-up /auth/verify /auth/reset

Student (signed in)
  /app                      dashboard
  /app/courses              my courses → /learn/[course]/[lesson]
  /app/exams                exams list → /app/exams/[id] (attempt) → result
  /app/assignments
  /app/payments             orders, installments, upload receipt, refund request
  /app/redeem               enter activation code
  /app/checkout/[product]
  /app/notifications /app/favorites /app/history
  /app/profile /app/devices /app/refer

Teacher
  /teach                    overview
  /teach/courses            → /teach/courses/[id] (structure, lesson editor, assessments)
  /teach/grading            submissions queue
  /teach/questions          Q&A inbox
  /teach/students
  /teach/earnings

Marketer
  /partner                  code, link, stats, earnings, payouts

Admin
  /admin                    overview KPIs
  /admin/users /admin/staff
  /admin/catalog            universities, branches, tracks
  /admin/courses            all courses + review queue
  /admin/products /admin/bundles /admin/coupons /admin/codes
  /admin/payments           approvals inbox
  /admin/installments       overdue, lock/unlock
  /admin/refunds /admin/payouts /admin/earnings
  /admin/reports            revenue, students by university/branch/subject, progress, video
  /admin/notifications      broadcast
  /admin/settings /admin/audit
```

---

## 5. Key user flows

**F1: Buy a subject (full payment, bank transfer)**
Course page → pick "Term access" → sign in/up → checkout (apply coupon/marketer code) → choose "Bank transfer" → see bank details → upload the receipt → order `pending_review` → admin approves → enrollment `active` until the term end → notification + email.

**F2: Buy in installments**
Checkout → "3 installments" → pay installment #1 (any method) → enrollment `active` → reminders 3 days and 1 day before each due date → if a due date passes and the grace period (default 3 days) ends unpaid, the enrollment becomes `locked` (content hidden, a banner explains why and offers to pay) → payment approved → `active` again. The admin can unlock or extend a due date at any time; every action is audited.

**F3: Activation code**
Student gets a code (from the owner or an agent) → `/app/redeem` → code validated (not used, not expired) → enrollment created → code marked as redeemed by this student.

**F4: Online gateway (when live)**
Checkout → Moyasar form (mada/Apple Pay/card) → webhook verified on the server (signature + amount) → order `paid` → enrollment. Payments are never trusted from the browser redirect alone.

**F5: Teacher publishes a course**
Teacher creates a course draft → adds units/lessons (video source, block editor or MDX import, attachments, quizzes) → "Submit for review" → owner/assistant admin reviews (comments or approves) → sets products/prices → publish → students see it. Edits to published lessons create a new draft revision that needs approval.

**F6: Timed exam**
Student opens the exam (inside its window, has attempts left) → server creates an attempt with a deadline → questions are served **without answers** → autosave → submit (or auto-submit at the deadline, checked on the server) → server grades → result + explanations are shown (if the teacher allows).

**F7: File assignment**
Student uploads a file before the deadline → teacher sees it in the grading queue → score + feedback → student is notified.

**F8: Device limit**
Sign in on a new device → if the student already has 2 active devices: blocked, with the message "you reached the device limit; sign out from a device or contact support" and a list of their devices → the admin can reset them.

**F9: Refund**
Student requests a refund from `/app/payments` → the system shows the consumption % and days since purchase → admin approves or rejects → on approval: enrollment `refunded`, ledger entries reversed, money returned manually (recorded).

**F10: Marketer sale**
A visitor opens `/r/AHMED10` → attribution is stored (30 days) → purchase → a commission entry goes to the marketer's ledger → the owner records the payout.

---

## 6. Non-functional requirements

- **Security**: server-side authorization on every action; passwords hashed (scrypt/argon2 via Better Auth); rate limits on auth and code redemption; signed URLs for files and video; CSRF protection; strict CSP; audit log; no secrets in the client; webhooks verified.
- **Privacy (Saudi PDPL)**: collect only what is needed, privacy policy, delete-my-account request, no third-party trackers in R1.
- **Performance**: Lighthouse mobile ≥ 90 on public pages; lesson page usable on 3G; images optimized.
- **Accessibility**: WCAG 2.1 AA, keyboard navigation, visible focus, text alternatives for visualizations.
- **i18n**: every UI string in message files (ar, en); RTL/LTR handled by logical CSS properties; code/math are always LTR.
- **Reliability**: daily DB backups (Ghaymah backups) + weekly off-site export; migrations are versioned.
- **Maintainability**: business logic in tested services; an `AGENTS.md` with rules for AI agents; every sprint ends with green checks.

---

## 7. Risks and mitigations

| Risk                                                     | Impact              | Mitigation                                                                                                                               |
| -------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| No Saudi legal entity → no online gateway                | Fewer conversions   | Launch with transfer/codes/manual; gateway code ready behind an interface; owner looks into a Saudi freelance license (وثيقة العمل الحر) |
| Paid video leaks via YouTube/Drive links                 | Revenue loss        | YouTube/Drive for free/demo lessons; paid lessons on hosted video with short-lived signed URLs + a visible watermark                     |
| Account sharing                                          | Revenue loss        | 2-device limit, session list, admin reset, watermark                                                                                     |
| Content production load (video + written, two audiences) | Slow catalog growth | Block editor + MDX import from the AI lecture prompt; start with a few flagship courses                                                  |
| Scope too big for one owner                              | Never launches      | Strict sprint gates; each sprint ships something usable on staging                                                                       |
| Installment lock disputes                                | Support load, trust | Clear terms at checkout, reminders, grace period, admin override, audit log                                                              |
| Hosted video bandwidth cost                              | Budget overrun      | Measure bucket egress pricing before choosing; Bunny Stream as a fallback (~$0.005–0.01/GB)                                              |
| Ghaymah is a young provider                              | Outage / lock-in    | Standard Postgres + S3 APIs + Docker image → portable; off-site backups                                                                  |
| Timed exam cheating                                      | Unfair grades       | Server-side deadline and grading, answers never sent early, per-attempt shuffling                                                        |

---

## 8. Test and launch plan

- **Unit tests** (Vitest) for every service: pricing, coupons, installments, lock/unlock, ledger, grading, permissions.
- **Integration tests** against a real Postgres (Docker/Testcontainers or a Ghaymah test DB) for orders → enrollments → ledger.
- **E2E** (Playwright, 375px + desktop, AR + EN): sign-up, buy by transfer + admin approval, redeem code, installment lock/unlock, watch lesson, timed exam, assignment grading, teacher publish flow.
- **Security pass** before launch: auth/role checks per route, rate limits, upload validation (type, size), signed URL expiry, dependency audit.
- **Staging** on Ghaymah after each sprint; **production** in S11 with a domain, backups and monitoring.
- **Soft launch**: one university subject + one Qudurat course with 20–50 students → fix issues → public launch.
