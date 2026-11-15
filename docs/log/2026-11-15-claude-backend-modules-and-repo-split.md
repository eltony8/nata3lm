# 2026-11-15 · Claude · Stats to dashboards, layered backend by module, repo split

**What**

1. Home page statistics removed; charts now on the admin dashboard (platform-wide) and the teacher dashboard (the teacher's own subjects). Admin chooses which subjects the home page shows and their order (`/admin/home`).
2. Backend split into layers, then packaged by module (ADR-014): `backend/modules/<module>/{controller,service,repository,dto,mapper,entity}/`. Modules: users, catalog, lessons, engagement, notifications, assessments, commerce, loyalty, reports, settings; shared pieces in `backend/common/`.
3. ESLint `no-restricted-imports` enforces the layers (no SQL outside repositories, pages call controllers only).
4. Repo split into `backend/`, `frontend/` (Next.js project dir) and `shared/` (pure code both use).
5. Bugs found while moving code: the loyalty leaderboard sorted by university name, and the home page's "most joined" subjects sorted by slug (both used a wrong column number in ORDER BY). Fixed.

**Checks**: `tsc` ok · lint 0 errors (3 old warnings in Antigravity's files) · format ok · vitest 206/206 · no migration diff · build ok · worker starts · E2E 137 passed, 2 skipped, 1 timeout under full-suite load that passes when rerun.

**Notes for other agents**: every path moved; see the heads-up at the top of `docs/tasks/QUEUE.md`. New aliases `@shared/*`; `@/server/*` now points to `backend/`.
