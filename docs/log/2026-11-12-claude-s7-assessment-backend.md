# 2026-11-12 · Claude (Opus 5.5) · S7 backend: quizzes, timed exams, assignments

**Requirements:** FR-080, FR-081, FR-082, RULE-023, INV-8, INV-9, US-006 (AC-014–AC-016).

- `src/lib/quiz.ts`: 6 question types (validation of data + answer), grading, deterministic per-attempt shuffle.
- Tables (migration `0006`): assessments, questions (answer server-only), attempts, submissions.
- Service: authoring (admins + course teachers), attempts with a server deadline (time limit capped by closing time), resume, autosave rejected after the deadline, submit grades on the server, auto-submit job (worker, every minute), results revealing answers only per `show_answers`, student list with attempt summary, assignments (owner's uploaded file, resubmit until graded), grading by course staff incl. assistants, grading queue.
- Worker: `exams.autosubmit` every minute.

**Checks:** unit ✓ (43) integration ✓ (66) lint/format ✓ on my files; worker starts.
**Note:** labs (FR-083) are practice in the browser (T-011); their results aren't graded on the server.
