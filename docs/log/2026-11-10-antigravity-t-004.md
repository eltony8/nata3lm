# 2026-11-10 Antigravity - T-004: Course Management UI

- **Date:** 2026-11-10
- **Agent:** Google Antigravity / Gemini
- **Task:** T-004 - Teacher and admin course management UI (`docs/tasks/T-004-course-management-ui.md`)
- **Branch:** `agent/t-004-course-management`
- **Related Requirements:** FR-026, FR-029, FR-030, FR-031, FR-032, FR-033, FR-034, AC-014

## What was built

1. **Teacher Course Management**:
   - `/ar/teach`: Gated my courses directory with status chips (`all`, `draft`, `in_review`, `published`, `archived`), "New course" button, empty state, and course cards with colored headers.
   - `/ar/teach/courses/new`: Course creation form inside `AppShell` with reference data loaders.
   - `/ar/teach/courses/[id]`: Tabbed course editor:
     - **Details Tab**: Course form with kind selection (`university_subject`, `track_course`, `general`), university dropdown + multi-select branches, track dropdown, auto-slug from English title, code, summary, 6 preset color swatches + custom color picker, term label & date range, and group link. Read-only banner when status is `in_review` or `published`.
     - **Structure Tab**: Interactive unit and lesson manager with optimistic updates, up/down reorder buttons, "move to unit" dropdown, add/edit/delete units and lessons, and free-preview badge toggle.
     - **Review Tab**: Review submission form with optional note input, review request history with status badges and admin decision notes, and optimistic status transition.
2. **Admin Review Queue**:
   - `/ar/admin/reviews`: Dedicated review queue ordered oldest-first, displaying submitted course titles, submitter, submission timestamp, and teacher's note.
   - Review decisions dialog with "Approve" (calls `decideReview` with "approved") and "Request changes" (requires a decision note).
3. **Admin Course Directory & Staff Management**:
   - `/ar/admin/courses`: Directory of all courses with status filter and search.
   - Course actions: edit course link, Archive / Restore status buttons.
   - Staff panel: lookup user by email (`lookupUserByEmail`), role selector (`teacher` / `teaching_assistant`), revenue share input (validated 0-100%, stored in bps, visible & editable strictly only if user has `courses.set_revenue_share` capability).
4. **Admin Catalog Management**:
   - `/ar/admin/catalog`: University, Campus/Branch, and Track management with add/edit/deactivate capabilities.
5. **Navigation & Theme Integration**:
   - Integrated `teach.nav` into `AppShell` for actors with `courses.create` or `courses.manage_any`.
   - Added admin navigation links (`admin/users`, `admin/courses`, `admin/reviews`, `admin/catalog`) to `AppShell` desktop sidebar and mobile horizontal nav strip.
6. **I18n**:
   - Comprehensive Arabic and English dictionaries updated with `teach.*`, `admin.reviews.*`, `admin.courses.*`, `admin.catalog.*`, and `errors.course.*`.
7. **End-to-End Test Suite**:
   - `tests/e2e/course-management.spec.ts`: Complete Playwright coverage for all 6 scenarios specified in the brief across mobile (`375px`) and desktop (`1280px`).

## Verification Outcomes

- `pnpm lint`: ✓ Passed (0 errors, 0 warnings)
- `pnpm format:check`: ✓ Passed (All matched files use Prettier code style)
- `pnpm typecheck`: ✓ Passed (0 TypeScript errors)
- `pnpm test`: ✓ Passed (23/23 unit tests)
- `pnpm test:integration`: ✓ Passed (30/30 integration tests)
- `pnpm test:e2e`: ✓ Passed (70/70 Playwright E2E tests, 0 failures)
- Screenshots:
  - `docs/screenshots/course-editor-structure-desktop.png`: Verified
  - `docs/screenshots/review-queue-mobile.png`: Verified
