# Nata3lm: Domain and data model

Status: **Approved** by the owner on 2026-11-10 (Phases 1–4 approved explicitly; Phases 5–8 pre-approved by the owner) · Version 1.0

> **للمالك:** هنا شكل البيانات: إيه الكيانات، وبتترابط إزاي، والحالات اللي كل كيان بيمر بيها، والقواعد اللي قاعدة البيانات لازم تضمنها. اللي اتبنى خلاص (الحسابات والكتالوج) مكتوب باختصار. الجديد هو المحتوى والفلوس والتقييم والتفاعل.

---

## 1. Bounded areas and ownership

| Area       | Entities                                                                                                                                                                            | Owner service                                              | Built    |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------- |
| Identity   | User, Session, Account, Verification, UserRole, StudentProfile                                                                                                                      | `users`, `profiles`                                        | 🔵 S2    |
| Reference  | University, Branch, Track                                                                                                                                                           | `catalog-admin`                                            | 🔵 S2/S3 |
| Catalog    | Course, CourseBranch, CourseStaff, Unit, Lesson, ReviewRequest                                                                                                                      | `courses`, `catalog-public`                                | 🔵 S3    |
| Content    | LessonRevision, File, Attachment                                                                                                                                                    | `content`                                                  | ⬜ S4    |
| Commerce   | Product, ProductItem, InstallmentDate, Order, InstallmentDue, Payment, ActivationCode, Coupon, CouponRedemption, ReferralCode, MarketerCode, Attribution, Enrollment, RefundRequest | `products`, `orders`, `payments`, `enrollments`, `refunds` | ⬜ S5–S6 |
| Money owed | LedgerEntry, Payout                                                                                                                                                                 | `ledger`                                                   | ⬜ S6    |
| Assessment | Assessment, Question, Attempt, Submission                                                                                                                                           | `assessment`, `grading`                                    | ⬜ S7–S8 |
| Engagement | LessonProgress, Favorite, LessonThread, ThreadReply, Notification, NotificationPref, PushSubscription                                                                               | `progress`, `qa`, `notifications`                          | ⬜ S9    |
| Platform   | Setting, AuditLog, EmailOutbox                                                                                                                                                      | `settings`, audit helper, `email`                          | ✅/🔵    |

Rule: each table is written by **one** service (its owner); others read through that service.

## 2. New entities (S4–S9)

### Content (S4)

- **File** `{id, bucketKey, mime, size, sha256, ownerId, purpose: attachment|receipt|submission|video|image, createdAt}`. Never public; served through a service that checks access and returns a signed URL ≤ 10 min (NFR-006).
- **Attachment** `{lessonId, fileId, title, downloadable, position}`.
- **Lesson** gains `video` (VideoSource) and `body` (validated block JSON). Published lessons are edited through
- **LessonRevision** `{id, lessonId, body, video, authorId, status: draft|in_review|approved|rejected, note, createdAt, decidedBy}`. Approval copies the revision into the lesson (FR-045).

### Commerce (S5–S6)

- **Product** `{id, type: term|lifetime|lesson|bundle, titleAr/En, priceHalalas, oldPriceHalalas?, installmentsAllowed, active}`.
  - `term`: access until course `termEndsAt` + term grace (RULE-004). `lifetime`: no end. `lesson`: one lesson. `bundle`: several courses.
- **ProductItem** `{productId, courseId?, lessonId?}`: which courses/lessons a product unlocks.
- **InstallmentDate** `{productId, seq 1..3, dueDate}`: the fixed per-subject dates (RULE-005).
- **Order** `{id, userId, productId, plan: full|installments, subtotal, couponDiscount, referralDiscount, creditUsed, total, couponId?, referralCodeId?, marketerCodeId?, status, createdAt}`. **Amounts are a snapshot**: later price changes never change an order.
- **InstallmentDue** `{orderId, seq, amount, dueAt, status, paidAt?}`: the student's own schedule, computed at checkout by RULE-006 (sum = order total; rounding remainder goes on the first share).
- **Payment** `{id, orderId, installmentDueId?, provider: bank_transfer|activation_code|manual|moyasar, amount, status, receiptFileId?, providerRef?, reviewedBy?, rejectReason?, createdAt}`.
- **ActivationCode** `{id, codeHash, batchId, productId, expiresAt?, redeemedBy?, redeemedAt?}` (RULE-022).
- **Coupon** `{id, code, kind: percent|fixed, value, startsAt, endsAt, maxUses, perUserLimit, productScope}` + **CouponRedemption** `{couponId, userId, orderId}`.
- **ReferralCode** `{userId, code}` (one per student). **MarketerCode** `{userId, code, commissionBps, studentDiscountBps, active}`.
- **Attribution** `{visitorKey or userId, marketerCodeId, expiresAt (30 days)}` (RULE-009).
- **Enrollment** `{id, userId, courseId, orderId?, source: order|code|manual|bundle, startsAt, endsAt?, status, lockReason?}`. **Access check = one place**: an `active` enrollment whose `endsAt` is null or in the future. One order can create several enrollments (bundle).
- **RefundRequest** `{id, orderId, reason, consumptionBps, requestedAt, status, decidedBy?, decidedAt?, note?}`.

### Money owed (S6)

- **LedgerEntry** `{id, beneficiaryId, kind, amount (signed halalas), orderId?, paymentId?, payoutId?, createdAt}`. **Append-only**: never updated or deleted; corrections and refunds add reversing entries.
  - kinds: `teacher_share`, `marketer_commission`, `referral_credit`, `credit_spent`, `refund_reversal`, `payout`, `adjustment`.
  - A beneficiary's balance = sum of their entries. Student referral credit lives here too (`referral_credit` +, `credit_spent` −).
- **Payout** `{id, beneficiaryId, amount, method, reference, paidAt, recordedBy}` → one negative `payout` ledger entry.

### Assessment (S7–S8)

- **Assessment** `{id, courseId, lessonId?, kind: check|quiz|exam|assignment|lab, title, timeLimitSec?, maxAttempts?, opensAt?, closesAt?, passBps?, showAnswers: never|after_submit|after_close}`.
- **Question** `{id, assessmentId, position, type, promptEn, promptAr, data, answer (server-only), explanationAr, points}`.
- **Attempt** `{id, assessmentId, userId, startedAt, deadlineAt, submittedAt?, questionOrder, answers, score?}`.
- **Submission** `{id, assessmentId, userId, fileId?, text?, submittedAt, score?, feedback?, gradedBy?, gradedAt?}`.

### Engagement (S9)

- **LessonProgress** `{userId, lessonId, videoSeconds, videoBps, readBps, checkPassed, completedAt?, updatedAt}`. Course consumption % (for refunds) is derived from these rows.
- **Favorite** `{userId, lessonId}`. Watch history = LessonProgress ordered by `updatedAt`.
- **LessonThread** `{id, lessonId, userId, body, status: open|answered|hidden}` + **ThreadReply** `{id, threadId, userId, body, isStaff}`.
- **Notification** `{id, userId, type, payload, readAt?}`, **NotificationPref** `{userId, type, email, push}`, **PushSubscription** `{userId, endpoint, keys}`.

## 3. Lifecycles (state machines)

| Entity         | States and transitions                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Course         | `draft → in_review → (published │ draft)`; `published → archived → draft` (built)                                                                 |
| Order          | `pending_payment → (paid │ partially_paid → paid)`; `→ cancelled` (unpaid, by student/admin); `paid/partially_paid → refunded`                    |
| InstallmentDue | `upcoming → due → (paid │ overdue → paid)`; `waived` by admin                                                                                     |
| Payment        | `pending_review → (approved │ rejected)`; codes/manual/gateway create `approved` directly; `approved → refunded`                                  |
| Enrollment     | `active ⇄ locked` (overdue installment / payment approved or admin unlock); `active → expired` (endsAt passed); `→ refunded`, `→ revoked` (admin) |
| RefundRequest  | `pending → (approved │ rejected)`                                                                                                                 |
| Attempt        | `in_progress → submitted` (by student or auto at deadline) `→ graded`                                                                             |
| LessonRevision | `draft → in_review → (approved │ rejected)`                                                                                                       |

## 4. Invariants (enforced in DB constraints or in the owning service, inside one transaction)

1. **INV-1** Sum of an order's InstallmentDue amounts = order total (service, checked at checkout).
2. **INV-2** An Enrollment is `active` only if: its order is fully paid, **or** every InstallmentDue of its order that is due more than _grace_ days ago is paid, **or** an admin unlocked it (audited).
3. **INV-3** Ledger entries are immutable (no UPDATE/DELETE in code; DB role permissions in production _approved default_).
4. **INV-4** Teacher share is computed per approved payment on its net amount (RULE-008); the sum of teacher shares + marketer commission ≤ payment amount (service check).
5. **INV-5** An activation code is redeemed at most once: `UPDATE … WHERE redeemedBy IS NULL` with a unique constraint (race-safe).
6. **INV-6** A coupon's `maxUses` and per-user limit are checked with a row lock at checkout (race-safe).
7. **INV-7** One active enrollment per (user, course): partial unique index on `status = 'active'`.
8. **INV-8** An exam attempt's answers are rejected after `deadlineAt` (server clock) and when the attempt limit is reached.
9. **INV-9** `Question.answer` is never selected by any query that feeds a student response (separate query helpers).
10. **INV-10** Money and percentages are integers (halalas, basis points); rounding remainders are assigned explicitly (first installment, platform for shares).

## 5. Sensitive data, retention, audit

| Data                      | Sensitivity          | Retention                                                                    |
| ------------------------- | -------------------- | ---------------------------------------------------------------------------- |
| Name, email, profile      | Personal             | Until account deletion (RULE-019)                                            |
| Receipts (images/PDF)     | Personal + financial | 5 years (_approved default_, accounting), access: super/assistant admin only |
| Orders, payments, ledger  | Financial            | Kept after account deletion, de-identified (A1)                              |
| Sessions (IP, user agent) | Personal             | Until expiry/sign-out                                                        |
| Assignment files          | Personal             | Until course archived + 1 year (_approved default_)                          |
| Audit log                 | Operational          | 3 years (_approved default_)                                                 |
| Email outbox              | Personal             | 90 days (_approved default_)                                                 |

## 6. Trade-offs I decided (tell me if you disagree)

| Decision                                                                                            | Why                                                                                                 | Alternative rejected                                              |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Installment dates on the **product** (per subject term) and a per-order **InstallmentDue** schedule | Fixed dates per subject (RULE-005) + each student's split differs (RULE-006)                        | Dates only on the order (loses "fixed per subject")               |
| **One access check** through Enrollment                                                             | Bundles, codes, manual activation and installments all end in the same row; locking = status change | Checking orders/payments on every lesson view (slow, error-prone) |
| **Append-only ledger** with signed amounts                                                          | Refunds and corrections are history, never edits; balances are a sum                                | Mutable balance columns (lose history, race conditions)           |
| Student referral credit **in the same ledger**                                                      | One mechanism for all money owed                                                                    | Separate wallet table                                             |
| Order amounts **snapshot**                                                                          | Price changes must not change past orders                                                           | Joining to current product price                                  |

## 7. Questions

None blocking. Retention periods in §5 were approved by the owner on 2026-11-10. They are not legal advice: confirm with an accountant before launch (tracked as OQ-4).
