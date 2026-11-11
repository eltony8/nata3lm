# T-011: Port the 15 visualizations and lab workspaces into lesson blocks

> **للمالك:** دي الرسومات التفاعلية والـ Labs اللي كانت في الموقع الأول (البوابات المنطقية، والـ sorting، والـ linked list، والـ SQL، والـ Python…). هتتنقل كـ blocks جوه الدروس الجديدة.

|              |                                                                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Assigned to  | Google Antigravity                                                                                                                                         |
| Branch       | `develop`                                                                                                                                                  |
| Requirements | FR-043, FR-083                                                                                                                                             |
| Source       | the first site's repo: `D:\work\eltony-learning` → `components/viz/*`, `components/labs/*`, `lib/viz/*`, `lib/labs/*`, `lib/runners/*`, `public/workers/*` |
| Reviewer     | Claude                                                                                                                                                     |

## Scope

- Block names are fixed in `src/lib/lesson-body.ts` (`vizNames`, `labKinds`). For each `viz` name and each `lab` kind, a client component in `src/components/blocks/viz/*` and `src/components/blocks/labs/*`, rendered by T-007's `BlockRenderer` instead of the placeholder.
- **Pure logic** (`lib/viz/*`, `lib/labs/*` from the old repo) goes to `src/lib/viz/*` and `src/lib/labs/*` **with their unit tests** (`tests/unit/viz-*.test.ts`). These paths are normally Claude's; for this task you may create them (new files only).
- **Code execution:** copy `lib/runners/*` → `src/lib/runners/*` and `public/workers/*` → `public/workers/*` unchanged in behavior: student code runs only in Web Workers, 5 s timeout terminates the worker, Pyodide/sql.js from jsDelivr (pinned versions as in the old repo). Never `eval`/`new Function` on the main thread.
- Each widget: the shared player (Play/Pause/Step/Reset), `aria-live` status, a text description (VizFrame), works at 375 px (wide SVGs scroll inside `dir="ltr"`), respects reduced motion.
- `props` come from the block JSON: validate them in each component with zod and show a friendly error box instead of crashing on bad props.
- Labs report pass/fail to the student only (practice). Exams are separate (T-010).

## Tests

- Unit: port the old logic tests (they must pass unchanged in meaning).
- E2E `tests/e2e/widgets.spec.ts`: a demo lesson (extend your `seed-demo-lessons` script) with one block of each viz and lab; each renders, one step works, a Python lab runs `print(1)` (allow up to 60 s for Pyodide), a SQL lab returns rows; no console errors.

## Do not touch

`src/server/**`, migrations, `src/lib/lesson-body.ts`. New dependencies only if the old repo used them (same major versions); list them in your log.

## Definition of done

All checks. Log file. Commit on `develop`, push. No PR.
