# AGENTS.md: rules for any AI agent working on Nata3lm (نتعلم)

> **للمالك:** الملف ده بيشرح لأي موديل (Claude أو Gemini أو Codex) المشروع ماشي إزاي، وإيه المسموح يعمله. حالة المشروع في `docs/PROJECT_STATUS.md`، وأي موديل يشتغل لازم يكتب اللي عمله في **Work log** هناك.

Read this file, then `docs/PROJECT_STATUS.md`, before changing anything. Start at `docs/README.md`. Requirements (approved, with IDs): `docs/requirements/REQUIREMENTS.md`. Technical decisions: `docs/TECHNICAL_DECISIONS.md`. Themes: `docs/THEME_SYSTEM_PLAN.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 1. Stack (fixed: don't change, upgrade majors or add frameworks without the owner)

Next.js 16.4 (App Router, **Cache Components on**, `proxy.ts` instead of middleware) · React 19 · TypeScript · Tailwind CSS v4 · PostgreSQL 17 + Drizzle ORM · zod · Vitest · Playwright · **pnpm only**.

## 2. Commands

```bash
pnpm db:up              # local Postgres in Docker (port 5433); needs Docker Desktop running
pnpm db:migrate         # apply migrations; pnpm db:generate --name <x> after a schema change
pnpm db:seed            # universities, branches, tracks (idempotent)
pnpm user:grant <email> <role> [--revoke]   # e.g. make yourself super_admin after signing up
pnpm dev                # http://localhost:3000 (redirects to /ar or /en)
pnpm lint && pnpm format:check && pnpm typecheck
pnpm test               # unit (no DB)
pnpm test:integration   # services against the real Postgres
pnpm build && pnpm test:e2e   # Playwright at 375px and 1280px against the production build
# k6 (needs `pnpm start` running): test:load:pages, test:load:rate-limit,
# test:load:auth (after `pnpm load:fixtures` and with AUTH_RATE_LIMIT_MAX=100000)
```

Copy `.env.example` to `.env.local` first.

**Definition of done for ANY change:** lint, format:check, typecheck, test, test:integration, build, test:e2e all pass. Write the result in the work log.

## 3. Architecture rules (don't break)

**Repo layout (2026-11-15):** `backend/` = all server code (modules, db, auth, jobs); `frontend/` = the Next.js app (`frontend/src/app`, components, themes, i18n, `frontend/public`); `shared/` = pure code both use (money, quiz checking, lesson format, video links, locales, theme options). Aliases: `@/server/*` → `backend/*`, `@shared/*` → `shared/*`, `@/*` → `frontend/src/*`. `shared/` imports nothing from either side. Commands are unchanged (`pnpm dev`, `pnpm build`, …) and run from the repo root.

1. **Backend by module (ADR-014):** `backend/modules/<module>/{controller,service,repository,dto,mapper,entity}/`. Page → controller → service → repository → entity; rows become DTOs through mappers. Pages call controllers only; services never write SQL; repositories hold no business rules. `pnpm lint` fails on a wrong import. See `docs/TECHNICAL_DECISIONS.md` §4 (ADR-014).
2. **Every service checks permissions itself** with `assertCan(actor, capability)` from `backend/common/permissions.ts`.
3. Money is integer halalas; percentages are basis points. No floats.
4. Every change to settings/orders/enrollments/payments/ledger writes `audit_log` in the same transaction.
5. **Themes change presentation only.** Pages get their components from `loadSlots(theme.id)` and pass the props typed in `frontend/src/themes/contracts.ts`. No data fetching or business logic inside `frontend/src/themes/**`.
6. **No raw hex in components.** Use token utilities (`bg-surface`, `text-ink`, `bg-primary`, `text-signal-ink`, `rounded-[var(--radius-card)]` …). Tokens live in `frontend/src/app/globals.css` and each theme's `tokens.css`.
7. All UI text comes from `frontend/src/i18n/dictionaries/{ar,en}.json` (same keys in both). Arabic is the default locale (RTL).
8. Exam answers never reach the browser before submission (S7).
9. **No Ghaymah (or any cloud) resources until launch (S11)**: owner's decision. Code on GitHub only.

## 4. Themes

- Add a theme: `frontend/src/themes/<id>/{manifest.ts,tokens.css,index.ts,components/*}`, its id in `shared/themes.ts` and one line in `frontend/src/themes/registry.ts`, `@import` its tokens in `globals.css`. Unit tests check every theme automatically.
- A theme may implement only some slots; missing ones fall back to `bosla`.
- Active theme + overrides live in the `settings` table (`theme.active`, `theme.overrides.<id>`), read through `getActiveTheme()` (cached, tag `theme`). Only `super_admin` may change them.

## 5. RTL / i18n / a11y

- Use logical properties (`ms-`, `me-`, `start-`, `end-`, `text-start`), never left/right.
- Code, math, numbers tables → `dir="ltr"`; English inside Arabic text → `<bdi>`.
- Touch targets ≥ 44px, visible focus, real `<a>`/`<button>`, `aria-label` on icon buttons. Test at 375px: no horizontal scroll.

## 6. Workflow

1. One focused task per branch: `sprint/<n>-<topic>` or `agent/<task>`. Commit messages in English, imperative, saying _why_.
2. Don't push to `main`; open a PR. CI must be green. Exception: Claude pushes task-queue updates (`docs/tasks/**`) straight to `main` so other agents always read the latest queue.
3. Write your work log as **a new file** `docs/log/YYYY-MM-DD-<agent>-<task>.md` (date, agent, what, files, checks, notes). Don't edit the Work log section of `docs/PROJECT_STATUS.md` (it caused merge conflicts).
4. Unsure or blocked: stop and write it under _For Claude_ in the status file instead of guessing.
