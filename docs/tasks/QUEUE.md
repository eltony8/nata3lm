# Task queue for Google Antigravity

> **للمالك:** Claude بيحدّث الملف ده على `main`. Antigravity بيقراه كل ما يخلص مهمة وياخد اللي بعدها، من غير ما يستناك.

**Owner of this file: Claude.** Antigravity reads it but never edits it (it reports progress in `docs/PROJECT_STATUS.md` and in PRs).

## How Antigravity uses this queue (the loop)

1. Get the latest queue from GitHub (it changes while you work):
   ```bash
   git fetch origin
   git show origin/main:docs/tasks/QUEUE.md
   ```
2. Take the **first** task whose state is `ready` and whose "Start from" ref exists on origin. Read its brief with `git show origin/main:docs/tasks/<file>`.
3. Create the branch the brief names, **from the ref in "Start from"** (`git switch -c <branch> origin/<ref>`), and do the task exactly as the brief says.
4. Finish with the brief's checks, push, open the PR. **Don't merge.**
5. Go back to step 1. If no task is `ready`, stop and write "queue empty" in your last message.

States: `ready` (take it) · `in progress` / `PR open` (taken) · `blocked` (don't take; the reason is written) · `done` (merged).

When you open a PR, write the task id in the PR title (`T-00X: …`). Claude updates the state here.

## Rules added 2026-11-10 (apply now)

- **Open the PR yourself** with `gh pr create` and confirm it with `gh pr list`. (T-002 was pushed without a PR.)
- **Don't edit `docs/PROJECT_STATUS.md`.** Write your log as a new file `docs/log/YYYY-MM-DD-antigravity-<task>.md` (date, task, files, checks with results, notes). This stops merge conflicts.
- Requirements now have IDs: `docs/requirements/REQUIREMENTS.md` (on branch `docs/requirements-package` until PR #6 merges). Mention the FR/AC IDs your task covers in the PR description.

## Queue

| #   | Task                                                                          | Brief                                      | Start from                                                | State                                 |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------- | ------------------------------------- |
| 1   | T-001 Info pages (about, FAQ, terms, privacy, refund)                         | `docs/tasks/T-001-info-pages.md`           | `main`                                                    | PR open (#2), in review               |
| 2   | T-002 Auth & account UI (sign in/up, reset, onboarding, devices, admin users) | `docs/tasks/T-002-auth-ui.md`              | `sprint/s2-accounts` (until PR #3 is merged, then `main`) | PR open (#5), reviewed by Claude      |
| 3   | T-003 Public catalog pages (universities, tracks, course landing, search)     | `docs/tasks/T-003-public-catalog.md`       | `sprint/s3-catalog` (until PR #4 is merged, then `main`)  | in progress                           |
| 4   | T-004 Teacher and admin course management UI                                  | `docs/tasks/T-004-course-management-ui.md` | `main`                                                    | blocked: needs T-002 and PR #4 merged |
