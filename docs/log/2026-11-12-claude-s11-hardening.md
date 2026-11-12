# 2026-11-12 · Claude (Opus 5.5) · S11 hardening (backend part)

**Requirements:** FR-011, RULE-019, NFR (security, availability, backups).

## What

- `GET /api/health`: 200 with DB round-trip time and `GIT_SHA`, 503 when Postgres is unreachable (2 s timeout), never cached.
- Security headers on every response (`next.config.ts`): `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `base-uri`/`object-src` limits, `Permissions-Policy`, COOP, and HSTS in production. `/sw.js` is served with `no-cache`.
- Account deletion (`services/account-deletion.ts`, actions `deleteMyAccount` and `adminDeleteAccount`): typed-email confirmation; personal data erased (sessions, credentials, profile, notifications, push, favorites, progress, attributions, referral code, outbox mail, roles); the user row becomes "Deleted user" with no email; orders, payments and ledger rows stay; access is revoked. Staff can't delete themselves, and nobody who is still owed money can be deleted.
- `Dockerfile` with two targets (`app` = standalone server with a health check, non-root; `worker` = migrations + pg-boss), `.dockerignore`.
- `pnpm db:backup [--keep N]`: `pg_dump` to the bucket under `backups/`, keeps the newest N.
- `docs/DEPLOY.md`: services, every env var, first deploy steps, launch checklist, backup/restore.

## Checks

- unit ✓ (43) · integration ✓ (90, incl. 3 new in `tests/integration/account-deletion.test.ts`) · eslint ✓ · prettier ✓
- `tsc --noEmit`: my files clean (the only error is Antigravity's uncommitted `BlockRenderer.tsx`).
- Dev server: `/api/health` → `{"status":"ok","db":"ok"}`; `/ar` response has the new headers.
- Not run: `docker build` (no Docker build here yet; run it before launch), `pnpm build` (blocked by the T-007 files in progress).

## Still open for launch

- Script CSP with per-request nonces (needs testing with every embed and Moyasar).
- UI for account deletion (`/app/account` "امسح حسابي" + admin button): add to Antigravity's queue.
- Full E2E pass, Lighthouse/axe, and the launch checklist in `docs/DEPLOY.md`.
