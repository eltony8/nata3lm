# T-014: Admin reports, dashboards, audit log and Theme Studio UI

> **للمالك:** لوحة الأدمن: أرقام اليوم، وتقارير الفلوس والطلاب والفيديو، وسجل مين غيّر إيه، وشاشة الثيمات (تختار الثيم وتعدّل ألوانه). وكمان لوحة المدرس ولوحة المسوّق.

|              |                                                   |
| ------------ | ------------------------------------------------- |
| Assigned to  | Google Antigravity                                |
| Branch       | `develop` (one working copy)                      |
| Requirements | FR-100–FR-105, FR-108, FR-121, RULE-015, RULE-020 |
| Theme        | Build and screenshot in **Console** first (T-012) |
| Reviewer     | Claude                                            |

## Backend (done, do not change it)

- Loaders `src/server/loaders/admin.ts`: `loadAdminOverview`, `loadRevenueReport(user, { from?, to?, groupBy? })`, `loadEarningsReport`, `loadCourseProgressReport(user, courseId)`, `loadVideoReport(user, courseId?)`, `loadStudentsReport`, `loadAuditLog(user, filter)`, `loadAuditFacets`, `loadTeacherDashboard`, `loadMarketerDashboard`, `loadThemeStudio`.
- Actions `src/server/actions/admin.ts`: `revenueReportAction`, `auditLogAction` (for client-side filtering/paging), `activateThemeAction(id)`, `saveThemeOverridesAction(id, overrides)`, `resetThemeOverridesAction(id)` (they refresh the theme cache for every visitor).
- Existing: payouts `recordPayoutAction` and ledger `listLedger` (S6), overdue installments `listInstallments` + unlock/extend/waive (S6), settings `saveSettingAction` + `loadSettings` (T-009).
- Permissions: money (revenue, earnings, payouts) = super admin only; other reports = assistant admin + super admin, and course staff for their own course's progress/video; audit log and Theme Studio = super admin. Loaders throw `ForbiddenError`: hide the links by role and show the 403 page if opened directly.
- Money is in **halalas** (`formatSar` in `src/lib/money.ts`); shares in basis points (÷ 100 = %).

## Screens

1. **`/admin`** overview cards: students, new users (24 h), pending payments, overdue installments, courses in review, unanswered questions, ungraded submissions, revenue (30 days, super admin only: `null` for others). Each card links to its list.
2. **`/admin/reports/revenue`**: date range + day/month toggle in the URL (`?from=&to=&group=`), totals (gross, fees, refunded, net), a bar chart of `series`, tables by product, method, coupon, marketer. CSV export of each table (client-side).
3. **`/admin/reports/earnings`**: earned / paid out / owed per person with roles; "سجّل دفعة" opens the payout form (`recordPayoutAction`), row → ledger (`listLedger`).
4. **`/admin/reports/students`**: by university, branch, track and course; total students and how many completed their profile.
5. **`/admin/reports/video`** (whole platform) and **`/teach/courses/[id]/reports`** (course staff): progress (students, average completion, per-lesson started/completed, assessments with attempts, average %, most-missed questions) and video (viewers, watch time, average reach, drop-off bars q1–q4/done).
6. **`/admin/audit`**: filters (actor id, entity, action prefix, date range) from `loadAuditFacets`, newest first, "load more" with `nextBefore`, expandable before/after JSON.
7. **`/admin/themes`** (Theme Studio, super admin): a card per theme (`manifest` name, description, screenshot from `docs/screenshots/themes/` if you have it), "active" badge, **Activate** with a confirm dialog ("هيتغير لكل الزوار فورًا"). Customize panel per theme: the option fields from `themeOptionsSchema` (colors, font pair, radius, styles, light/dark), live preview using the returned `cssVars` on a sample card/button/header, **Save** and **Reset to theme defaults**.
8. **`/teach`** dashboard: my courses with students, unanswered questions (→ `/teach/questions`), ungraded submissions (→ `/teach/grading`), my earnings balance.
9. **Marketer dashboard** (`/app/marketing`, marketers only): codes with share link (`/r/<code>`), commission %, student discount %, orders, sales, commission earned and owed.

## Tests (E2E `tests/e2e/admin-reports.spec.ts`)

1. Super admin opens every report page; numbers render; revenue CSV downloads.
2. Assistant admin: revenue/earnings/audit/themes are not linked and return 403 when opened.
3. Theme Studio: change the primary color of the active theme → the home page uses it; reset → back to default. Activate another theme → home page changes; switch back to Console at the end.
4. Teacher dashboard and course report open for the course's teacher only.
5. 375 px and 1280 px, AR and EN, no console errors.

## Definition of done

All checks. Log `docs/log/YYYY-MM-DD-antigravity-t-014.md`. Commit your files on `develop` and push. No PR.
