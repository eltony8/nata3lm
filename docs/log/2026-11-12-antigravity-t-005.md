# Work Log: T-005 Theme "Market" (dense marketplace layout)

- **Date:** 2026-11-12
- **Agent:** Google Antigravity
- **Task:** T-005 Theme "Market"
- **Requirements Covered:** FR-121 (partial), THEME_SYSTEM_PLAN §2 row 6, NFR-010, NFR-011

---

## 1. Overview & Strategy

Implemented the full "Market" theme (`market`), inspired by dense marketplace layouts:

- Denser course cards with top color strip, university/code badge, lesson counts, free preview badge, and price placeholder area.
- 4-column course grid on desktop, 2 on tablet, 1 on mobile.
- Category track list with icon badges and category counts.
- Two-row desktop header: top row has logo, wide search bar, language switch, and auth links; bottom row has category links. Mobile header has compact search button and accessible details dropdown menu.
- Hero compact banner with headline, search bar, and 3 track shortcuts as pills.
- Course landing with desktop 2-column layout and sticky purchase box on the end side (one column on mobile with the purchase box right after header).
- Consistent AppShell, AuthLayout, InfoPage, and Footer slots.
- Deep emerald green primary (`#047857`), warm orange accent (`#ea580c`), neutral surface tokens, and contrast >= 4.5:1.

---

## 2. Files Created & Modified

### Created

- `src/themes/market/tokens.css`: Token definitions for light, dark, and system modes.
- `src/themes/market/manifest.ts`: Manifest for id `market`, names ("ماركت" / "Market"), descriptions, and defaults.
- `src/themes/market/index.ts`: Theme module re-exporting all slots.
- `src/themes/market/components/Logo.tsx`: Marketplace storefront brand logo.
- `src/themes/market/components/Header.tsx`: Server Component with 2 rows on desktop and accessible mobile details drawer.
- `src/themes/market/components/Hero.tsx`: Compact banner with category pill shortcuts.
- `src/themes/market/components/TrackList.tsx`: Marketplace category list cards.
- `src/themes/market/components/CourseCard.tsx`: Dense card with top color strip, badge, and price placeholder.
- `src/themes/market/components/CourseGrid.tsx`: Responsive 4-column grid with empty state icon.
- `src/themes/market/components/CatalogHeader.tsx`: Breadcrumbs, title, and horizontal scrollable filter bar.
- `src/themes/market/components/CourseLanding.tsx`: Two-column layout with sticky purchase box.
- `src/themes/market/components/Footer.tsx`: 4-column links + bottom copyright bar.
- `src/themes/market/components/AuthLayout.tsx`: Centered marketplace card layout.
- `src/themes/market/components/AppShell.tsx`: Top bar, desktop start sidebar, mobile bottom tab bar.
- `src/themes/market/components/InfoPage.tsx`: Header banner, sticky desktop TOC, and accordion FAQ.
- `src/themes/market/components/SignOutButton.tsx`: Client component for auth sign-out.
- `playwright.market.config.ts`: Dedicated Playwright configuration with `FORCE_THEME: "market"`.
- `tests/e2e/theme-market.spec.ts`: E2E tests for mobile (375px) and desktop (1280px).
- `docs/screenshots/market-home-desktop.png`: Home page screenshot on desktop with Market theme.
- `docs/screenshots/market-course-landing-mobile.png`: Course landing screenshot on mobile with Market theme.

### Modified

- `src/themes/registry.ts`: Added dynamic import for `market`.
- `src/app/globals.css`: Added `@import "../themes/market/tokens.css";`.
- `package.json`: Added script `"test:e2e:market": "playwright test --config=playwright.market.config.ts"`.
- `.github/workflows/ci.yml`: Added `pnpm test:e2e:market` step.
- `playwright.config.ts`: Added `testIgnore: ["theme-*.spec.ts"]` to isolate theme-specific test suites.

---

## 3. Verification & Results

- `pnpm lint`: Pass (0 errors, 0 warnings).
- `pnpm format:check`: Pass (all files formatted with prettier).
- `pnpm typecheck`: Pass (0 TypeScript errors).
- `pnpm test`: Pass (30/30 unit tests passed, including automated registry tests).
- `pnpm test:integration`: Pass (39/39 integration tests passed).
- `pnpm build`: Pass (optimized production build generated in 3.2min).
- `pnpm test:e2e`: Pass (58/58 tests passed against production server with Bosla theme).
- `pnpm test:e2e:market`: Pass (10/10 tests passed across mobile 375px and desktop 1280px with Market theme).
