# T-005: Theme "Market" (dense marketplace, inspired by EduMall's layout approach)

> **للمالك:** تصميم تاني كامل للمنصة بأسلوب "متجر كورسات": قوايم كبيرة، وكروت كتير، والسعر والخصم ظاهرين. ده واحد من الـ 10 تصميمات. هيتبني دلوقتي عشان نتأكد إن نظام الـ Themes شغال فعلًا مع تصميم مختلف تمامًا.

|              |                                                                                   |
| ------------ | --------------------------------------------------------------------------------- |
| Assigned to  | Google Antigravity                                                                |
| Branch       | `agent/t-005-theme-market` from `origin/main` (needs PR #8 merged: `FORCE_THEME`) |
| Requirements | FR-121 (partial), THEME_SYSTEM_PLAN §2 row 6, NFR-010, NFR-011                    |
| Reviewer     | Claude                                                                            |

## Rules

- **Original design.** Take only the layout _approach_ (dense marketplace). Don't copy EduMall's code, images, icons, text, colors or name.
- A theme is presentation only: no data fetching, no business logic, same props as Bosla (`src/themes/contracts.ts`). Don't change contracts. If a slot needs data it doesn't get, write it under "For Claude".
- Implement **every slot**: Header, Hero, TrackList, Footer, InfoPage, AuthLayout, AppShell, CourseCard, CourseGrid, CatalogHeader, CourseLanding.
- Tokens only (no raw hex in components): add `src/themes/market/tokens.css` (light + dark + system, like Bosla) and `@import` it in `src/app/globals.css`.

## Look (must differ from Bosla in layout, not just colors)

- **Header:** two rows on desktop: top row logo + wide search field + language + sign in; second row category bar (Universities, Qudurat, Tahsili, Teachers). Mobile: logo + search icon + menu.
- **Hero:** compact banner with headline + search + 3 track shortcuts as pills; no illustration card.
- **TrackList:** horizontal row of category tiles with icon + count style label.
- **CourseCard:** denser: color strip on top, code + university line, title, lessons count, "free preview" badge, price area placeholder at the bottom (prices arrive in S5; show nothing when there's no price).
- **CourseGrid:** 4 columns desktop, 2 tablet, 1 mobile; empty state with an icon.
- **CatalogHeader:** breadcrumb + title + filter chips as a horizontal scrollable bar (`overflow-x-auto`, no page scroll).
- **CourseLanding:** two columns desktop: content left/start, sticky purchase box on the end side; one column on mobile with the box after the summary.
- **Footer:** 4 columns of links + bottom bar.
- **AuthLayout / AppShell / InfoPage:** consistent with the above (AppShell: top bar + left/start sidebar that becomes a bottom tab bar on mobile).
- Palette suggestion (yours to refine, contrast ≥ 4.5:1): deep green primary, warm orange accent for badges, light neutral background. Fonts: keep the loaded Alexandria + Tajawal.

## Files

`src/themes/market/{manifest.ts,tokens.css,index.ts,components/*}`, one line in `src/themes/registry.ts`, one `@import` in `src/app/globals.css`.
Manifest: `id: "market"`, names AR/EN ("ماركت" / "Market"), descriptions, defaults, style lists.

## Tests

- Unit: automatic (registry tests cover every theme).
- **E2E** `tests/e2e/theme-market.spec.ts`: add a third Playwright project `market-mobile` (375px) whose `webServer` env sets `FORCE_THEME=market`. The simplest way is a second config `playwright.market.config.ts` reusing the main one, plus a script `test:e2e:market`. Visit home, `/ar/universities/umm-al-qura`, `/ar/courses/demo-data-structures`, `/ar/auth/sign-in`, `/ar/faq`: `html[data-theme=market]`, h1 visible, no horizontal scroll, no console errors.
- Add `pnpm test:e2e:market` to CI after `pnpm test:e2e` (allowed CI change).

## Do not touch

`src/server/**`, `src/themes/{contracts,registry*,resolve,options}.ts` (except the one registry line), `src/themes/bosla/**`, `src/app/**` pages, `package.json` deps (a script line is OK), migrations.

## Definition of done

All checks from AGENTS.md + `pnpm test:e2e:market`. Screenshots (with `FORCE_THEME=market pnpm dev`): home desktop, course landing mobile. Log file in `docs/log/`. PR `T-005: theme Market`. Don't merge.
