# T-006: Theme "Console" (app-like, dashboard-first, inspired by WPLMS's layout approach)

> **للمالك:** تصميم تالت بأسلوب "تطبيق": قايمة جانبية داكنة في كل الصفحات، والصفحة الرئيسية شبه لوحة تحكم. ده تاني تصميم من الـ 10.

|              |                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Assigned to  | Google Antigravity                                                                             |
| Branch       | `agent/t-006-theme-console` from `origin/main` (after T-005 is merged, to reuse its E2E setup) |
| Requirements | FR-121 (partial), THEME_SYSTEM_PLAN §2 row 7                                                   |
| Reviewer     | Claude                                                                                         |

Same rules, files, tests and "do not touch" list as **T-005**, with `id: "console"`, names "كونسول" / "Console", script `test:e2e:console`.

## Look (must differ from Bosla and Market in layout)

- **Header:** none at the top on desktop. A **dark side navigation** on the start side on every page (logo, nav links, language, sign in / user). Mobile: a top bar with a menu button opening the same nav as a drawer (`<details>` or a dialog, accessible).
- **Hero:** a "dashboard" welcome panel: headline, short text, and 3 stat-like tiles that link to the tracks (no invented numbers: use labels, not counts).
- **TrackList:** list rows with icon, title, text and a chevron.
- **CourseCard:** horizontal row card (icon square with the course color tint, title, code, lesson count, free badge).
- **CourseGrid:** a list/table-like stack, not a grid; on desktop 2 columns of rows.
- **CatalogHeader:** compact title bar with breadcrumbs and a filter select.
- **CourseLanding:** tabs-like sections (Overview, Outline) rendered as anchors, with the CTA box at the top on mobile.
- **Footer:** minimal one-line footer inside the content area.
- **AppShell:** reuses the same dark side navigation (one consistent shell).
- Palette suggestion: near-black navigation, light content area, electric blue primary; dark mode should feel native. Contrast ≥ 4.5:1.

## Definition of done

As T-005, screenshots: home desktop, admin users page desktop (sign in as the E2E super admin).
