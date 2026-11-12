# 2026-11-12 · Claude (Opus 5.5) · S10 reports, audit and Theme Studio backend

**Requirements:** FR-100, FR-101, FR-102, FR-103, FR-104, FR-108, FR-121 (backend), RULE-015, RULE-020.

## What

- `services/reports.ts`:
  - revenue (totals, Riyadh-date series by day/month, by product, method, coupon, marketer; super admin only)
  - earnings per teacher/marketer (earned, paid out, owed)
  - course progress (students, completion per lesson, assessments, most-missed questions graded with `isCorrect`)
  - video (viewers, watch time, average reach, drop-off buckets)
  - students by university, branch, track and course
  - admin overview (revenue hidden from assistant admins)
  - teacher and marketer dashboards
  - audit log viewer with filters, prefix match on actions, and keyset paging; facets for the filter dropdowns
- New capability `audit.view` (super admin).
- `services/themes.ts`: `getThemeStudioState`. Loader `loadThemeStudio` adds manifests, merged options and CSS variables. Actions activate/save/reset refresh the theme cache with `updateTag`.
- Actions `actions/admin.ts`, loaders `loaders/admin.ts`. UI brief `docs/tasks/T-014-admin-reports-ui.md`.
- Overdue installments (FR-105) and settings (FR-107) already had backend in S6/S5.

## Checks

- unit ✓ (43) · integration ✓ (87, incl. 9 new in `tests/integration/reports.test.ts`) · eslint ✓ · prettier ✓
- `tsc --noEmit`: my files are clean (the only error is Antigravity's uncommitted `BlockRenderer.tsx`).

## Notes

- Raw `sql` comparisons with dates must pass ISO strings with `::timestamptz` (postgres-js doesn't serialize `Date` inside `sql`), and GROUP BY expressions are inlined, not parameters.
