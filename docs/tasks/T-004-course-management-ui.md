# T-004: Teacher and admin course management UI

> **للمالك:** دي لوحة المدرس (يعمل كورس، ويضيف وحدات ودروس، ويبعته للمراجعة)، ولوحة الأدمن (مراجعة الكورسات ونشرها، والجامعات والفروع، والمدرسين ونسبهم). الـ Backend جاهز من Claude.

|             |                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Assigned to | Google Antigravity                                                                                                                 |
| Written by  | Claude, 2026-11-10                                                                                                                 |
| Branch      | `agent/t-004-course-management`                                                                                                    |
| Start from  | `origin/main` **after T-002 and PR #4 are merged** (needs T-002's `AppShell` and S3's backend). Until then this task is `blocked`. |
| Reviewer    | Claude                                                                                                                             |

## Backend you build on (don't change it)

- **Actions** `src/server/actions/catalog.ts` (all return `ActionResult`; errors include `course.not_editable`, `course.wrong_status`, `course.empty_course`, `course.slug_taken`, `course.invalid_reference`, `course.invalid_order`, `course.not_a_teacher`, `forbidden`, `invalid` with `fields`).
- **Loaders** `loadManagedCourses(user, status?)`, `loadCourseEditor(user, courseId)` (has `canEdit`, `staff`, `units[].lessons[]`, `reviews[]`), `loadReviewQueue(user)`, `loadAdminCatalog(user)`.
- **Permissions** (`src/server/permissions.ts`): `courses.create` (teacher, admins), `courses.manage_any` (admins), `courses.set_revenue_share` (super admin), `catalog.manage` (admins). Use `can(user, …)` to show/hide UI. The server checks again.
- All of these read the session → render inside `<Suspense>`; use `requireUser`.

## Pages (inside `AppShell`; add nav items by role)

| Route                | Who              | Content                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `teach`              | teacher, admins  | My courses (status chips: مسودة / في المراجعة / منشور / مؤرشف), filter by status, "New course"                                                                                                                                                                                                                                                                                                               |
| `teach/courses/new`  | `courses.create` | Course form: kind → university (+ branches multi-select) or track; titles AR/EN; slug (auto from English title, editable); code; summary AR/EN; color (6 preset swatches from the design + custom hex); term label/end date; group link                                                                                                                                                                      |
| `teach/courses/[id]` | staff, admins    | Tabs: **Details** (same form), **Structure** (units with lessons; add/rename/delete; **move up/down buttons** for units and lessons, and "move to unit" select, then save with `reorderUnits`/`arrangeLessons`; free-preview toggle; minutes), **Review** (submit with a note; history of reviews with the admin's notes). Read-only banner when `canEdit` is false, explaining why (in review / published). |
| `admin/reviews`      | admins           | Queue (oldest first) → open course editor read-only + Approve / Request changes (note required)                                                                                                                                                                                                                                                                                                              |
| `admin/courses`      | admins           | All courses, status filter, Archive / Restore to draft, **Staff** panel: add by user email (lookup via the existing admin users loader), role teacher/assistant, revenue share % (visible and editable only with `courses.set_revenue_share`; store as basis points: 40% → 4000)                                                                                                                             |
| `admin/catalog`      | `catalog.manage` | Universities with branches, tracks: add/edit/deactivate (actions `saveUniversity`, `saveBranch`, `saveTrack`)                                                                                                                                                                                                                                                                                                |

No drag-and-drop library (no new dependencies): up/down buttons are enough and accessible.

## Dictionaries

`teach.*`, `admin.reviews.*`, `admin.courses.*`, `admin.catalog.*`, and `errors.course.*` for every code above. Same keys in AR and EN.

## Tests (E2E `tests/e2e/course-management.spec.ts`)

Use the T-002 helpers (sign-up via mailbox, `SUPER_ADMIN_EMAILS`). Make a teacher with the admin users screen (grant "teacher").

1. Teacher creates a university course, adds 2 units and 3 lessons, moves a lesson to the other unit, reorders units; the order persists after reload.
2. Submit with zero lessons shows the `empty_course` message (use a second course).
3. Submit → editor turns read-only; admin sees it in `admin/reviews`, requests changes with a note → teacher sees the note and can edit again → resubmit → admin approves → the course appears at `/ar/courses/<slug>`.
4. Admin sets the teacher's share to 40%; an assistant admin doesn't see the share field.
5. Admin adds a branch to a university in `admin/catalog`; it appears in the course form.
6. A student opening `/ar/teach` or `/ar/admin/reviews` gets 404. 375px: no horizontal scroll (tables scroll in a box), no console errors.

## Do not touch

`src/server/**`, migrations, scripts, `package.json`/lockfile, `next.config.ts`, `src/proxy.ts`, `.github/**`.

## Definition of done

Same commands as T-003. Screenshots: course editor Structure tab (desktop), review queue (mobile). Work-log line, PR `T-004: course management UI`, base `main`. Don't merge.
