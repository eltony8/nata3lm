# THEME_SYSTEM_PLAN: Multi-Theme System (Theme Studio)

> **للمالك:** دي خطة نظام الـ 10 تصميمات: إزاي هيتبني، وهيأثر على أنهي ملفات، وهيدخل في أنهي Sprint. محتاجة موافقتك قبل التنفيذ.

_Requested 2026-11-10. Status: **approved 2026-11-10**: architecture + Bosla theme in S1, 2 themes in S3–S4, remaining 7 + Theme Studio in S9.5. Platform = edu-platform (brand نتعلم)._

## 1. Analysis of the current state (phase 1 of the request)

| Project                                 | What exists                                                                                                                      | What it means for themes                                                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edu-platform` (the new platform)       | Docs only (requirements, technical decisions, status). **No code, DB, backend, admin or pages yet.**                             | Nothing to theme yet. The right moment to design the theme architecture: every page will be built theme-ready from day one, with no rewrite later.                               |
| `eltony-learning` (the old static site) | Next.js static export, MDX content, quizzes, labs. **No backend, DB, users, roles or admin**, and its Phase-1 rules forbid auth. | It can't hold a central "active theme" setting or a Super Admin. Adding a theme system there would mean building a backend inside a site we decided to replace. Not recommended. |

The request assumes an existing backend, DB, APIs and admin panel. Those will exist in `edu-platform` after S2–S5. The plan below therefore puts the theme **architecture** into the foundation and the **10 themes + Theme Studio** after the pages they restyle exist.

## 2. About the 10 references

The references are paid WordPress themes. We build **10 original designs inspired by each reference's layout approach**: header pattern, hero type, catalog browsing, card density, dashboard style. We don't copy their code, images, icons, text or brand names, so the theme names are our own. Images are licensed (Unsplash/Pexels license, or our own photos/illustrations), stored in our bucket, never hot-linked.

| #   | Our theme                        | Inspired by     | What makes it different                                                                                               |
| --- | -------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | **Bosla** (default, direction C) | our own         | Blueprint grid, progress-path as the signature, indigo + cyan signal                                                  |
| 2   | **Campus**                       | Eduma           | Classic academy: top bar + mega menu, photo hero with big search, category tiles, rating cards with instructor avatar |
| 3   | **Studio**                       | MasterStudy     | Clean catalog with a sidebar filter, video-first lesson page with a curriculum sidebar, minimal cards                 |
| 4   | **Bloom**                        | EduBlink        | Playful rounded shapes, pastel blobs, illustrated hero, bouncy cards                                                  |
| 5   | **Scholar**                      | Edubin          | Institutional/university look: navy + gold, serif headings, news/events-style sections, formal footer                 |
| 6   | **Market**                       | EduMall         | Dense marketplace: category mega menu, horizontal carousels, price/discount-first cards, sale badges                  |
| 7   | **Console**                      | WPLMS           | App-like: dark side navigation everywhere, dashboard-first home for signed-in users, data-heavy panels                |
| 8   | **Minimal**                      | Tutor Starter   | Content-first, a lot of white space, typographic hierarchy, very light chrome                                         |
| 9   | **Landing**                      | Astra Education | Conversion long-scroll: big promise, social proof, pricing table, FAQ, sticky CTA                                     |
| 10  | **Community**                    | BuddyBoss       | Social style: left app nav, activity feed, course groups/Q&A front and center, profile-centric dashboard              |

That makes 10 with Bosla included. If you want 10 **plus** Bosla, we add an 11th.

## 3. Architecture (phase 2 of the request)

**Principle:** a theme changes **presentation only**. Data, services, permissions and URLs stay the same for every theme.

```
src/themes/
  contracts.ts            typed props for each slot (HeaderProps, HeroProps, CourseCardProps, CourseCatalogProps,
                          CourseDetailProps, TeacherProfileProps, StudentDashboardProps, LessonLayoutProps,
                          AuthLayoutProps, FooterProps, …)
  registry.ts             id → lazy import of the theme manifest (code-split: only the active theme ships)
  resolve.ts              server: active theme + overrides (from DB, cached, revalidated on change)
  Slot.tsx                <Slot name="CourseCard" {...props}/> → active theme's component, fallback to base
  base/                   shared accessible primitives (Button, Dialog, Input…) driven by CSS variables
  <theme-id>/
    manifest.ts           id, name, description, preview image, default tokens, supported options
    tokens.css            CSS variables scoped to [data-theme="<id>"] (light + dark)
    components/           only the slots this theme overrides (Header, Hero, CourseCard, …)
```

- **Rendering:** the root layout reads the active theme on the server and sets `<html data-theme="…" data-mode="light|dark" dir lang>`. The admin's overrides go in as inline CSS variables, so the page never flashes the wrong theme.
- **Pages** fetch data through services, then render `<Slot>`s. Adding a theme never touches a page or a service.
- **Customize options** (validated with zod): primary, secondary, background, text, font family (from a list of Arabic + Latin font pairs), radius, button style (`solid|outline|pill|sharp`), header style (variants the theme declares), footer style, card style, light/dark/auto. Contrast is checked: the admin gets a warning below 4.5:1.

**Database:** no new tables. We use the planned `settings` table:

- `theme.active` = `"bosla"`
- `theme.overrides.<id>` = JSON of the options above
- Every activate/customize/reset writes an `audit_log` row.

**Preview:** `/admin/themes/<id>/preview` sets a signed, httpOnly preview cookie that only works with a Super Admin session. The admin can browse the whole site (home, catalog, course, teacher, dashboard, lesson, auth) with real data in that theme. A preview bar offers **Back to Theme Gallery** and **Activate this theme**. Other users never see a preview. Leaving the preview clears the cookie.

**Theme Studio** (`/admin/themes`): 10 cards, each with a real screenshot (generated by a Playwright script from the preview routes and stored in the bucket), name, description, the buttons Preview / Customize / Activate, and an "active" badge. Customize opens a side panel with a live preview iframe, Save, and Reset to defaults.

**Permissions:** a new capability `theme.manage`, Super Admin only, checked inside the service. Students, teachers and other admins only see the active theme. Themes never touch roles.

## 4. Files affected (in `edu-platform`)

- New: `src/themes/**` (contracts, registry, resolve, Slot, base, 10 theme folders), `src/app/[locale]/admin/themes/**` (gallery, preview, customize), `src/server/services/themes.ts`, `scripts/theme-screenshots.ts`, `tests/unit/themes.*`, `tests/e2e/themes.spec.ts`
- Changed: root `layout.tsx` (theme resolution), `src/server/permissions.ts` (`theme.manage`), `src/server/db/schema/settings.ts` (keys only, no new table), every public/student/teacher page (render through slots: done from the start, so it's not a rewrite)
- Docs: `TECHNICAL_DECISIONS.md` (theme architecture), `PROJECT_REQUIREMENTS.md` (Theme Studio feature), `PROJECT_STATUS.md` (sprint)

## 5. Where it fits in the roadmap (recommended)

1. **S1 Foundation:** theme architecture + the default **Bosla** theme. Every page from then on is built with slots.
2. **S3–S4:** add **2 contrasting themes** (e.g. Market + Console) while the catalog, course and lesson pages are built. This keeps the slot contracts honest.
3. **New sprint S9.5 "Theme Studio":** after S9, when home, catalog, course, teacher, dashboard, lesson and auth pages all exist. Remaining 7 themes, gallery, preview, customize, activate, screenshots.
4. **Testing (phases 6–7 of the request):** every page type × every theme at 375px and 1280px, AR and EN, no console errors, roles unchanged, active theme survives a restart (it's in the DB).

**Cost:** about **+3 sprints** of work (10 themes × ~10 page types). No extra hosting cost: themes are code-split, so performance stays the same.

## 6. Acceptance (from the request)

10 truly different themes · preview for each · switch from admin · every user sees the active theme · all pages work in every theme · no data loss · no console errors · mobile + desktop · active theme persists after restart.
