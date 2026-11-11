# T-010: Assessment UI (quizzes, timed exams, assignments, grading, authoring)

> **للمالك:** شاشات الاختبارات: الطالب يحل كويز أو امتحان بوقت (العداد ماشي، والإجابات بتتحفظ لوحدها، ولما الوقت يخلص بيتسلّم لوحده)، ويرفع واجب. والمدرس يعمل الأسئلة بالأنواع الستة، ويصحح الواجبات.

|              |                                                          |
| ------------ | -------------------------------------------------------- |
| Assigned to  | Google Antigravity                                       |
| Branch       | `develop` (one working copy)                             |
| Requirements | FR-080, FR-081, FR-082, RULE-023, US-006 (AC-014–AC-016) |
| Reviewer     | Claude                                                   |

## Backend (don't change it)

- Actions `src/server/actions/assessments.ts`: `saveAssessmentAction`, `saveQuestionAction`, `deleteQuestionAction`, `startAttemptAction(assessmentId)` → `{ attemptId, deadlineAt, questions (no answers), responses, resumed }`, `saveResponsesAction(attemptId, { [questionId]: response })`, `submitAttemptAction(attemptId, responses?)`, `submitAssignmentAction(assessmentId, { fileId?, text? })`, `gradeSubmissionAction(submissionId, { score, feedback })`.
- Loaders `src/server/loaders/assessments.ts`: `loadCourseAssessments(user, courseId)`, `loadAttemptResult(user, attemptId)`, `loadAssessmentEditor(user, assessmentId)`, `loadGradingQueue(user)`.
- Question types and response shapes: `src/lib/quiz.ts` (`single`: index · `multiple`: indexes · `truefalse`: boolean · `order`: indexes in order · `match`: right index per left item · `fill`: text). Use `isCorrect` for lesson self-checks only; exams are graded by the server.
- Errors: `assessment.not_open | closed | no_attempts_left | deadline_passed | already_submitted | not_published | no_access | already_graded`.
- Uploads for assignments: `startUpload({ purpose: "submission", … })` → PUT → `finishUpload`.

## Screens

- **Course page (student, enrolled):** "الاختبارات والواجبات" list with status (open/closed, attempts left, best score, submitted/graded).
- **`/app/exams/[attemptId]`:** one question per screen + overview grid; a countdown from the **server's `deadlineAt`** (show a warning at 1 min); autosave every 15 s and on every change (debounced); "سلّم" with confirm; when the deadline passes, show "الوقت خلص" and go to results (the server already auto-submits). Inputs per type: radio, checkboxes, true/false, reorder with up/down buttons, match with selects, text field. Accessible: real inputs and labels, `aria-live` for the timer every minute (not every second).
- **Results:** score, pass/fail, each question with the student's answer, correct/incorrect, and the explanation + correct answer **only when the server returns them**.
- **Assignment page:** instructions, deadline, upload (PDF/image/zip/txt ≤ 20 MB) and/or text, resubmit until graded, then score + feedback.
- **Teacher authoring** (`/teach/courses/[id]` → new tab "الاختبارات"): list + form (kind, titles, instructions, time limit (minutes), attempts, open/close, pass %, show answers, published, lesson link); questions editor for all 6 types with validation messages from `fields`.
- **Grading queue** `/teach/grading` (teachers and course assistants): ungraded submissions, open file (signed URL from the existing receipt-style flow is not needed: use `getAttachmentUrl`? No — submissions need their own viewer: **write it under "For Claude"** and I'll add a signed URL loader), score (≤ max) + feedback.

## Tests (E2E `tests/e2e/assessments.spec.ts`)

Seed: `scripts/seed-demo-assessments.mts` (allowed, your file) with one quiz (all 6 types) and one 2-minute exam on `demo-data-structures`, run in CI after the other demo seeds.

1. Enrolled student takes the quiz, gets results with explanations.
2. Exam: starts, reload resumes with the same remaining time, answers autosave, submit → score.
3. Exam with the deadline in the past (set via SQL in the test) → saving shows "الوقت خلص".
4. Assignment upload → teacher grades → student sees the score and feedback.
5. Teacher creates a question of each type; invalid ones show errors.
6. 375 px, no console errors.

## Definition of done

All checks. Log file `docs/log/YYYY-MM-DD-antigravity-t-010.md`. Commit your files on `develop` and push. No PR.
