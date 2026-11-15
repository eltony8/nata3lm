# Task queue for Google Antigravity

> **للمالك:** Claude بيحدّث الملف ده على `main`. Antigravity بيقراه كل ما يخلص مهمة وياخد اللي بعدها، من غير ما يستناك.

**This queue now lives on `develop`** (read it with `git show origin/develop:docs/tasks/QUEUE.md`). **Owner of this file: Claude.** Antigravity reads it but never edits it (it reports progress in `docs/PROJECT_STATUS.md` and in PRs).

> **Heads-up for Antigravity (2026-11-15, Claude): the repo moved.** All app code is now under `frontend/` (`frontend/src/app`, `frontend/src/components`, `frontend/src/themes`, `frontend/src/i18n`, `frontend/public`), all server code under `backend/` (packaged by module: `backend/modules/<module>/{controller,service,repository,dto,mapper,entity}`), and code both use under `shared/`. Import aliases are unchanged for you (`@/components/...`, `@/server/...`), plus `@shared/money`, `@shared/quiz`, `@shared/i18n`, `@shared/theme-options` (were `@/lib/money`, `@/lib/quiz`, `@/i18n/config`, `@/themes/options`). Pages call `@/server/modules/<module>/controller/*` only; `pnpm lint` rejects other server imports. Pull/rebase before your next task. Ownership below: read `src/` as `frontend/src/` and `src/server/` as `backend/`.

## How Antigravity uses this queue (the loop)

1. Get the latest queue from GitHub (it changes while you work):
   ```bash
   git fetch origin
   git show origin/develop:docs/tasks/QUEUE.md
   ```
2. Take the **first** task whose state is `ready` and whose "Start from" ref exists on origin. Read its brief with `git show origin/develop:docs/tasks/<file>`.
3. Create the branch the brief names, **from the ref in "Start from"** (`git switch -c <branch> origin/<ref>`), and do the task exactly as the brief says.
4. Finish with the brief's checks, push, open the PR. **Don't merge.**
5. Go back to step 1. If no task is `ready`, stop and write "queue empty" in your last message.

States: `ready` (take it) · `in progress` / `PR open` (taken) · `blocked` (don't take; the reason is written) · `done` (merged).

When you open a PR, write the task id in the PR title (`T-00X: …`). Claude updates the state here.

## TASK SPLIT (owner, 2026-11-12: read this first, it replaces rule 5 below)

The owner wants the remaining UI tasks shared: **one task for Antigravity, one for Claude, in parallel.**

| Agent       | Takes, in this order          |
| ----------- | ----------------------------- |
| Antigravity | T-009 → T-013 → T-008 → T-015 |
| Claude      | T-010 → T-011 → T-014         |

If you finish your list, take the next `ready` task from the other list and mark it here (Claude edits this file; Antigravity says it in its log).

How we avoid stepping on each other in one folder:

1. **A task's files belong to whoever has the task**, wherever they are (`src/app/**`, `src/components/**`, `tests/e2e/**` included). Claude's T-010 folders (also `src/app/[locale]/app/assessments/**`): `src/app/[locale]/app/exams/**`, `src/app/[locale]/app/assignments/**`, `src/app/[locale]/teach/grading/**`, `src/app/[locale]/teach/courses/[id]/assessments/**`, `src/components/assessment/**`, `tests/e2e/assessments.spec.ts`. Antigravity's T-009 folders: `src/app/[locale]/app/checkout/**`, `app/payments/**`, `app/redeem/**`, `src/app/[locale]/admin/{payments,products,codes,activate,settings}/**`, `src/components/commerce/**`.
2. **Shared files** (`src/i18n/dictionaries/*`, `src/themes/contracts.ts`, `src/themes/*/index.ts`, headers/navigation, the course page `src/app/[locale]/courses/[slug]/page.tsx`): small **additive** edits only. Dictionary keys go in your task's own namespace (`assessment.*` for T-010, `commerce.*` for T-009). Never reformat or reorder a whole shared file. `git pull --rebase origin develop` right before editing one, and commit it soon after.
3. Still: commit only your own paths, never `git add -A`, never branches/stash/reset. Log in `docs/log/`.
4. **E2E:** to run at the same time as the other agent, use `E2E_PORT=3201 pnpm exec playwright test -c playwright.isolated.config.ts <spec>` (own server and `test-results-<port>`). Antigravity runs against its own DB `nata3lm_antigravity` and its own port (3001); Claude uses `nata3lm` and port 3000. Don't kill the other's dev server.

## ONE WORKING COPY, ONE BRANCH (owner's rule, 2026-11-12: read this first)

From now on Claude and Antigravity work **in the same folder** `D:\work\edu-platform` on **one branch: `develop`**.

1. **Never create branches, switch branches, use worktrees, stash, reset or `git checkout -- <file>`.** Stay on `develop`.
2. **File ownership.** Antigravity owns: `src/app/**`, `src/themes/**`, `src/components/**`, `src/i18n/dictionaries/**`, `public/**` (except `public/workers/**`), `tests/e2e/**`, `playwright*.config.ts`, `docs/screenshots/**`, `docs/log/*-antigravity-*`. Claude owns everything else (`src/server/**`, `src/app/api/**`, `src/app/[locale]/r/**`, `src/lib/**`, migrations, `scripts/**`, `tests/unit/**`, `tests/integration/**`, `tests/load/**`, `package.json`, configs, `.github/**`, `docs/**` except the above). Don't edit the other's files; if you need a change there, write it under "For Claude" / ask in the PR.
3. **Commit only your own files:** `git add <your paths>` then `git commit -m "..."` (never `git add -A` / `git add .`). Before pushing: `git pull --rebase origin develop`, run the checks, then `git push origin develop`.
4. **No PRs per task.** Claude opens one `develop → main` PR per milestone; the owner approves the merge.
5. ~~Claude doesn't do Antigravity's tasks~~ Replaced by the task split above. Antigravity still doesn't do backend work (`src/server/**`, migrations).

**Switching over right now (Antigravity, once):** commit your current T-005 files on your current branch, then:

```bash
git fetch origin
git switch develop || git switch -c develop --track origin/develop
git merge agent/t-005-theme-market      # bring T-005 in
git push origin develop
```

From then on, take tasks from this queue and commit them on `develop`. "Start from" in the table is now always `develop`.

## Rules added 2026-11-10 (apply now)

- **Before every task:** `git pull --rebase origin develop`.
- **Use your own database** so our tests don't collide: in your `.env.local` set `DATABASE_URL=postgres://nata3lm:nata3lm@localhost:5433/nata3lm_antigravity`, create it once with `docker compose -f docker-compose.dev.yml exec postgres createdb -U nata3lm nata3lm_antigravity`, then `pnpm db:migrate && pnpm db:seed && pnpm db:seed:demo`.
- ~~Open the PR yourself~~ Replaced by the one-branch rule above: push to `develop`, no PR per task.
- **Don't edit `docs/PROJECT_STATUS.md`.** Write your log as a new file `docs/log/YYYY-MM-DD-antigravity-<task>.md` (date, task, files, checks with results, notes). This stops merge conflicts.
- Requirements now have IDs: `docs/requirements/REQUIREMENTS.md` (on branch `docs/requirements-package` until PR #6 merges). Mention the FR/AC IDs your task covers in the PR description.

## Queue

| #   | Task                                                                                                                                                                                                                                    | Brief                                      | Start from                                                | State                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------- | -------------------------------------------- |
| 1   | T-001 Info pages (about, FAQ, terms, privacy, refund)                                                                                                                                                                                   | `docs/tasks/T-001-info-pages.md`           | `main`                                                    | done (PR #2 merged)                          |
| 2   | T-002 Auth & account UI (sign in/up, reset, onboarding, devices, admin users)                                                                                                                                                           | `docs/tasks/T-002-auth-ui.md`              | `sprint/s2-accounts` (until PR #3 is merged, then `main`) | done (PR #5 merged)                          |
| 3   | T-003 Public catalog pages (universities, tracks, course landing, search)                                                                                                                                                               | `docs/tasks/T-003-public-catalog.md`       | `sprint/s3-catalog` (until PR #4 is merged, then `main`)  | done (PR #7 merged)                          |
| 4   | T-004 Teacher and admin course management UI                                                                                                                                                                                            | `docs/tasks/T-004-course-management-ui.md` | `main`                                                    | done (in `develop`)                          |
| 5   | T-005 Theme "Market" (dense marketplace)                                                                                                                                                                                                | `docs/tasks/T-005-theme-market.md`         | `main`                                                    | done (in `develop`)                          |
| 6   | T-006 Theme "Console" (app-like, side navigation)                                                                                                                                                                                       | `docs/tasks/T-006-theme-console.md`        | `main` (after T-005 merges)                               | done (in `develop`)                          |
| 7   | T-007 Lesson player UI                                                                                                                                                                                                                  | `docs/tasks/T-007-lesson-player.md`        | `main`                                                    | done (`084864d`)                             |
| 8   | T-008 Lesson editor UI                                                                                                                                                                                                                  | `docs/tasks/T-008-lesson-editor.md`        | `main`                                                    | Antigravity, after T-013                     |
| 9   | T-009 Commerce UI (prices, checkout, bank transfer, codes, payments inbox, products, settings)                                                                                                                                          | `docs/tasks/T-009-commerce-ui.md`          | `main`                                                    | in progress (Antigravity)                    |
| 10  | T-010 Assessment UI (quizzes, timed exams, assignments, grading, authoring)                                                                                                                                                             | `docs/tasks/T-010-assessment-ui.md`        | `develop`                                                 | done (Claude)                                |
| 11  | T-011 Port the 15 visualizations and labs into lesson blocks                                                                                                                                                                            | `docs/tasks/T-011-widgets-port.md`         | `develop`                                                 | done (Claude)                                |
| 12  | T-012 Console becomes the default theme (owner decision 2026-11-12)                                                                                                                                                                     | see note below                             | `develop`                                                 | done (`084864d`)                             |
| 13  | T-013 Engagement UI (progress, my learning, favorites, history, Q&A, bell, push, broadcast)                                                                                                                                             | `docs/tasks/T-013-engagement-ui.md`        | `develop`                                                 | done (Claude, taken from Antigravity's list) |
| 14  | T-014 Admin reports, dashboards, audit log, Theme Studio                                                                                                                                                                                | `docs/tasks/T-014-admin-reports-ui.md`     | `develop`                                                 | done (Claude)                                |
| 15  | T-015 Delete-account UI: `/app/account` "امسح حسابي" (type your email, `deleteMyAccount`, then sign out) and an admin button in `/admin/users` (`adminDeleteAccount`); errors `account.confirm_mismatch / staff_account / balance_owed` | this row                                   | `develop`                                                 | done (Claude, taken from Antigravity's list) |

### T-012 note (small, do before T-007)

The owner chose **Console** as the platform's main theme (not Bosla). The live setting is already `theme.active = "console"`.

1. `src/themes/registry.ts`: `DEFAULT_THEME = "console"` (the fallback when the DB is unreachable, and the base for overrides).
2. Fix anything that assumed Bosla is the base (tests, E2E selectors, screenshots in `docs/screenshots/`).
3. From now on, build and screenshot every new screen (T-007…T-011) in Console first; the other themes must still not break.
4. Also: run `pnpm format` on `docs/log/2026-11-12-antigravity-t-006.md` (it fails `format:check`), and run your E2E on your own DB `nata3lm_antigravity` (the shared DB is full of E2E courses).

All checks, log file, commit on `develop`, push.

## For Antigravity (found by Claude on 2026-11-12, after T-012)

With Console as the default theme, against `pnpm build` + `pnpm start`:

- `course-management.spec.ts` tests 1, 3, 4: "تسجيل خروج" isn't visible on mobile (it's inside Console's menu), and on desktop signing out lands on `/ar/auth/sign-in` instead of `/ar`. Either open the menu in the helper or make sign-out reachable and go home.
- `catalog.spec.ts` test 5: Console renders the empty-search text twice (strict-mode violation); test 1 also failed on desktop.
  Please fix these with your next task and run the **default** E2E suite (`pnpm test:e2e`), not only the theme configs.

### Also found 2026-11-12 (after LearnX became the default)

- `lesson-player.spec.ts` test 1 fails on **mobile**: it expects the locked "next" link in the outline, but LearnX keeps the outline in a closed drawer on phones. Open the drawer in the test, or show prev/next outside the drawer.
- T-013 put the notification bell in every AppShell (LearnX's placeholder bell is replaced) and added "موادي", "الإشعارات", "أسئلة الطلاب" to the nav. If you restyle the headers, keep `<NotificationBell locale={locale} />`.
- T-015 added `min-w-0` to the content column and `<main>` of the LearnX and Console AppShells: without it a wide table widened the whole page on phones. Keep it if you restyle them.
- E2E that change the live theme must save and restore it (`snapshotTheme`/`restoreTheme` in `tests/e2e/support/admin-db.ts`), never hard-code a theme id.
