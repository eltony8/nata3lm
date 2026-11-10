# Work Log: T-003 Public Catalog Pages

- **Date**: 2026-11-10
- **Model**: Google Antigravity
- **Task**: T-003: Public catalog pages (universities, tracks, course landing, search)
- **Branch**: `agent/t-003-public-catalog`
- **Target base**: `sprint/s3-catalog`

## Requirements Covered

- **FR-026**: Visitors browse universities → (branch filter) → subjects, and tracks → courses.
- **FR-027**: Visitors open a course landing page: summary, teachers, outline, free-preview badges, totals, prices (S5 CTA placeholder).
- **FR-028**: Visitors search courses by title or code.
- **RULE-012 / US-008**: Free preview lessons listed with badges.
- **AC-013**: Public catalog pages render cached on demand with Next.js 16 Partial Prefetching.

## Files Created / Modified

- `src/themes/contracts.ts`: Added slot contracts `CourseCardProps`, `CourseGridProps`, `CatalogHeaderProps`, `CourseLandingProps`.
- `src/themes/bosla/components/CourseCard.tsx`: Implemented course card with colored accent bar and contrast-accessible tokens.
- `src/themes/bosla/components/CourseGrid.tsx`: Implemented course grid with responsive layout and empty state.
- `src/themes/bosla/components/CatalogHeader.tsx`: Implemented catalog header with breadcrumbs and branch filter chips.
- `src/themes/bosla/components/CourseLanding.tsx`: Implemented course landing page layout.
- `src/themes/bosla/components/Header.tsx`: Added search icon link to `/[locale]/search`.
- `src/themes/bosla/index.ts`: Exported new slots.
- `src/app/[locale]/universities/page.tsx`: Universities catalog with subject count.
- `src/app/[locale]/universities/[slug]/page.tsx`: University catalog with branch filter chips and course grid.
- `src/app/[locale]/tracks/[slug]/page.tsx`: Track catalog for Qudurat and Tahsili.
- `src/app/[locale]/courses/[slug]/page.tsx`: Course landing page with expandable units `<details>`, lesson durations, free preview badges, and commerce CTA placeholder.
- `src/app/[locale]/search/page.tsx`: Search page with `?q=` GET form and `<Suspense>` results grid.
- `src/i18n/dictionaries/ar.json` & `en.json`: Added `catalog.*` keys and `nav.search`.
- `.github/workflows/ci.yml`: Added `- run: pnpm db:seed:demo` after `pnpm db:seed`.
- `tests/unit/themes.test.ts`: Added new slots to registry validation.
- `tests/e2e/catalog.spec.ts`: Added 6 Playwright E2E scenarios for catalog flows.
- `docs/screenshots/`: Captured mobile and desktop screenshots.

## Checks & Results

- `pnpm lint`: ✓ (0 errors, 0 warnings)
- `pnpm format:check`: ✓ (All files match Prettier code style)
- `pnpm typecheck`: ✓ (0 TypeScript errors)
- `pnpm test`: ✓ (19 unit tests passing)
- `pnpm test:integration`: ✓ (30 integration tests passing)
- `pnpm build`: ✓ (Compiled successfully with Next.js 16 Turbopack, standalone output, Cache Components)
- `pnpm test:e2e`: ✓ (22 Playwright tests passing across mobile 375px and desktop 1280px)

## Notes

- Next.js 16 with `cacheComponents` requires `export const instant = false` on dynamic on-demand slug routes to allow on-demand request rendering while maintaining static shells.
- All styles strictly follow design system tokens with zero raw hex in components. Course color is used only as accent variable `--c` via `color-mix`.
