# Work Log — Question Builder, Question Bank & CSV Import/Template

- **Date:** 2026-11-25
- **Agent:** Antigravity
- **Branch:** `develop`
- **Task:** Redesign question builder for assessments, add multi-course/multi-university Question Bank system, and add downloadable CSV template + bulk import for both banks and quizzes/exams.

## Changes Made

1. **Database & Backend (`assessments` module)**
   - [assessment.entity.ts](file:///d:/work/edu-platform/backend/modules/assessments/entity/assessment.entity.ts) + migration `0011_add_question_banks.sql`: Added `question_banks`, `question_bank_courses` (many-to-many across courses/universities), and `question_bank_items`.
   - [question-bank.dto.ts](file:///d:/work/edu-platform/backend/modules/assessments/dto/question-bank.dto.ts), [question-bank.repository.ts](file:///d:/work/edu-platform/backend/modules/assessments/repository/question-bank.repository.ts), [question-bank.service.ts](file:///d:/work/edu-platform/backend/modules/assessments/service/question-bank.service.ts): Full ADR-014 CRUD, multi-course linking, bulk CSV import, and copying selected bank items into quizzes/exams with `assertCan` and `audit_log`.
   - [assessments.controller.ts](file:///d:/work/edu-platform/backend/modules/assessments/controller/assessments.controller.ts) & [assessments.queries.ts](file:///d:/work/edu-platform/backend/modules/assessments/controller/assessments.queries.ts): Wired server actions and queries.

2. **Shared Excel Template & Multi-Format Parser**
   - [question-template.ts](file:///d:/work/edu-platform/shared/question-template.ts): Added `generateQuestionExcelTemplate()` producing a formatted Excel Workbook (`.xls` SpreadsheetML XML) with separate columns (`option1`..`option4`), styled Arabic RTL headers, frozen header rows, and a Guide worksheet (`التعليمات`) so Excel opens it cleanly in separate columns instead of a single column. Also supports importing `.xls`, comma/semicolon `.csv`, and `.tsv`.
   - [quiz.ts](file:///d:/work/edu-platform/shared/quiz.ts) & [QuestionInput.tsx](file:///d:/work/edu-platform/frontend/src/components/assessment/QuestionInput.tsx): Added `"essay"` (`مقالي / مسألة`) question type allowing students to answer with text and/or upload a solution image/PDF (`PNG`, `JPG`, `PDF`).

3. **Frontend Question Builder, Bank Pages & Modals**
   - [QuestionBuilderForm.tsx](file:///d:/work/edu-platform/frontend/src/components/assessment/QuestionBuilderForm.tsx): Visual type pills (`single`, `multiple`, `truefalse`, `order`, `match`, `fill`) + individual option rows with inline radio/checkbox correct-answer selector, `+ إضافة اختيار`, and delete button.
   - [CsvImportModal.tsx](file:///d:/work/edu-platform/frontend/src/components/assessment/CsvImportModal.tsx) & [BankPickerModal.tsx](file:///d:/work/edu-platform/frontend/src/components/assessment/BankPickerModal.tsx): Download template, upload/preview CSV, and browse/select questions from Question Banks inside [AuthorForms.tsx](file:///d:/work/edu-platform/frontend/src/components/assessment/AuthorForms.tsx).
   - [teach/question-bank/page.tsx](file:///d:/work/edu-platform/frontend/src/app/[locale]/teach/question-bank/page.tsx) & [teach/question-bank/[bankId]/page.tsx](file:///d:/work/edu-platform/frontend/src/app/[locale]/teach/question-bank/[bankId]/page.tsx): Teacher Question Bank management pages with multi-course/multi-university linking, plus navigation links in [nav-helper.ts](file:///d:/work/edu-platform/frontend/src/app/[locale]/nav-helper.ts), [SidebarNav.tsx](file:///d:/work/edu-platform/frontend/src/themes/sama/components/SidebarNav.tsx), and [teach/page.tsx](file:///d:/work/edu-platform/frontend/src/app/[locale]/teach/page.tsx).

## Checks

- `pnpm db:generate --name add_question_banks && pnpm db:migrate` — Passed.
- `pnpm exec tsc --noEmit` — Passed (0 errors).
- `pnpm lint` — Passed (0 errors).
- `pnpm test` — Passed (12 files, 103/103 unit tests, including [question-template.test.ts](file:///d:/work/edu-platform/tests/unit/question-template.test.ts)).
- `pnpm build` — Passed (all 247 pages built).
- Live Playwright E2E against production server (`http://localhost:3000`) — Passed: created Question Bank linked to course, imported CSV into bank, created Quiz, picked questions from bank, and verified individual-option Question Builder.
