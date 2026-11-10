# T-003: Public catalog pages (universities, tracks, course landing, search)

> **للمالك:** دي الصفحات اللي الطالب بيدوّر فيها على مادته قبل ما يشترك: الجامعات، والقدرات/التحصيلي، وصفحة الكورس، والبحث. Claude عمل الـ Backend، وAntigravity هيبني الواجهة.

|             |                                                                |
| ----------- | -------------------------------------------------------------- |
| Assigned to | Google Antigravity                                             |
| Written by  | Claude, 2026-11-10                                             |
| Branch      | `agent/t-003-public-catalog`                                   |
| Start from  | `origin/sprint/s3-catalog` (if PR #4 is merged, `origin/main`) |
| Reviewer    | Claude                                                         |

## Backend you build on (don't change it)

- **Loaders** (`src/server/loaders/catalog.ts`, cached, safe to call in any server component, no Suspense needed): `loadUniversities()`, `loadUniversityCatalog(slug)`, `loadTrackCatalog(slug)`, `loadPublicCourse(slug)`. Each returns `null` for unknown/unpublished → call `notFound()`.
- **Search:** `loadSearch(q)` reads the query string, so render results inside `<Suspense>`.
- Shapes: read the return types in `src/server/services/catalog-public.ts`. Course cards carry `lessonCount`, `hasFreePreview`, `branchIds`, `color`, `code`, `termLabel`.
- **Demo data:** `pnpm db:seed && pnpm db:seed:demo` creates 3 published courses (2 at Umm Al-Qura, 1 Qudurat).

## Pages (`src/app/[locale]/…`, themed through slots)

| Route                 | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `universities`        | Grid of universities with "N subjects". Links to each.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `universities/[slug]` | University header. **Branch filter** chips (`?branch=<slug>`): a course shows for a branch when its `branchIds` is empty (all branches) or contains that branch. Course grid. Empty state when nothing is published yet.                                                                                                                                                                                                                                                                                                                      |
| `tracks/[slug]`       | Same for Qudurat/Tahsili (no branches).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `courses/[slug]`      | Course landing: colored header (use the course `color` only as a **thin accent bar or icon background** via `style={{ "--c": color }}` + `color-mix`; text stays token colors for contrast), title, code, term, university/branches or track, teachers, summary. **Outline**: units as `<details>` (first open), lessons with minutes and a "مجاني" badge on free previews. Totals (lessons, hours). **CTA box:** "الاشتراك والأسعار هتظهر هنا قريبًا" placeholder (commerce is S5). Free preview lessons are listed but not linked yet (S4). |
| `search`              | `?q=` form (GET) + results grid. The header gets a search icon linking here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Slots to add (contracts + Bosla implementation)

`CourseCard`, `CourseGrid` (with empty state), `CatalogHeader` (title, subtitle, breadcrumb, optional filter chips), `CourseLanding` (header + outline + CTA area as children). Add the names to the slot list in `tests/unit/themes.test.ts`.

### SEO

`generateMetadata` on every page (title, description = summary). Breadcrumbs (`nav aria-label`). Use `generateStaticParams` **only** for the locale; slugs render on demand.

## Dictionaries

`catalog.*` keys in `ar.json` and `en.json` (same keys). Use the locale's field (`titleAr`/`titleEn`, `nameAr`/`nameEn`).

## Tests

- **E2E** `tests/e2e/catalog.spec.ts` (needs `pnpm db:seed && pnpm db:seed:demo`; add the demo seed to the CI step after `pnpm db:seed`):
  1. `/ar/universities` lists Umm Al-Qura with a subject count; click through to its catalog.
  2. Branch filter: choosing a branch keeps all-branch courses and branch-specific ones; another branch hides `demo-data-structures` (it's limited to Al-Abidiyah).
  3. `/ar/courses/demo-data-structures` shows the outline, the free badge on "المصفوفات", the CTA placeholder; `/en/...` shows English titles.
  4. `/ar/tracks/qudurat` lists the Qudurat demo course.
  5. Search "CS 214" finds Data Structures; a random string shows the empty state.
  6. Unknown slugs → 404. All pages at 375px: no horizontal scroll, no console errors.
- CI: in `.github/workflows/ci.yml` add `- run: pnpm db:seed:demo` right after `pnpm db:seed` (this is the **only** CI change allowed).

## Do not touch

`src/server/**`, migrations, scripts, `package.json`/lockfile (no new dependencies), `next.config.ts`, `src/proxy.ts`. Missing backend data → write it under "For Claude" in `docs/PROJECT_STATUS.md`.

## Definition of done

```bash
pnpm db:up && pnpm db:migrate && pnpm db:seed && pnpm db:seed:demo
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm test:integration
pnpm build && pnpm test:e2e
```

Screenshots in the PR: `/ar/universities/umm-al-qura` (mobile), `/ar/courses/demo-data-structures` (desktop). Work-log line, PR `T-003: public catalog pages`, base = the "Start from" branch. Don't merge.
