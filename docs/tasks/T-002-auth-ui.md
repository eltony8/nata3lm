# T-002: Auth and account UI (frontend for Sprint 2)

> **للمالك:** دي واجهة تسجيل الدخول والحساب: صفحات الدخول والتسجيل ونسيت الباسورد، والبروفايل، والأجهزة، وإدارة المستخدمين للأدمن. Claude عمل الـ Backend كله، وAntigravity هيبني الصفحات بس فوقه.

|             |                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------- |
| Assigned to | Google Antigravity (Gemini)                                                                        |
| Written by  | Claude, 2026-11-10                                                                                 |
| Branch      | `agent/t-002-auth-ui`                                                                              |
| Start from  | `origin/sprint/s2-accounts` (the backend). If that PR is already merged, start from `origin/main`. |
| Size        | Medium/large: about 20 files                                                                       |
| Reviewer    | Claude                                                                                             |

## The backend you build on (already done, don't change it)

Read these files first. They are the contract:

| What                  | File                                                                 | How the UI uses it                                                                                                                                                                                                                                                                |
| --------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth client           | `src/lib/auth-client.ts`                                             | `authClient.signUp.email`, `authClient.signIn.email`, `authClient.signIn.social({ provider: "google" })`, `authClient.requestPasswordReset`, `authClient.resetPassword`, `authClient.sendVerificationEmail`, `authClient.signOut`. Check exact params in the `better-auth` types. |
| Current user (server) | `src/server/auth/session.ts`                                         | `getCurrentUser()` (null if signed out), `requireUser(locale, next)` (redirects to sign-in). **Request-time:** call inside a `<Suspense>` boundary (Cache Components, see `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`).                |
| Google on/off         | `googleEnabled` in `src/server/auth/auth.ts`                         | Show the Google button only when `true` (pass it as a prop from a server component).                                                                                                                                                                                              |
| Page data             | `src/server/loaders/account.ts`                                      | `loadOnboarding(user)`, `loadMyDevices(user)`, `loadAdminUsers(user, { q, page })`                                                                                                                                                                                                |
| Mutations             | `src/server/actions/account.ts`, `src/server/actions/admin-users.ts` | `saveMyProfile(input)`, `signOutDevice(sessionId)`, `adminResetDevices(userId)`, `adminSetStatus(userId, status)`, `adminSetRole(userId, role, granted)`. All return `ActionResult` (`src/server/actions/result.ts`).                                                             |
| Permissions           | `src/server/permissions.ts`                                          | `canEnterAdmin(user)` decides whether to show `/admin`. The server enforces it again.                                                                                                                                                                                             |
| Emails in dev         | table `email_outbox`                                                 | No email provider locally: verification and reset links are in this table.                                                                                                                                                                                                        |

Sign-up sends `locale` (the current page locale) as an extra field so emails come in the right language.

## Pages to build

All under `src/app/[locale]/`. They are themed: add slots, don't hard-code a look into pages.

### New slots (in `src/themes/contracts.ts` + Bosla implementation, same pattern as T-001's `InfoPage`)

- `AuthLayout`: `{ title, subtitle?, children }`. A centered card on a blueprint-grid background, the logo on top, max-width 440px.
- `AppShell`: `{ user: { name, email }, nav: NavLink[], isAdmin: boolean, children }`. Signed-in area layout: a top bar (logo, user menu with "sign out"), and side navigation on desktop that becomes a horizontal scroll strip on mobile (`dir="ltr"` is **not** needed here; use logical properties).
- Add both names to the slot list in `tests/unit/themes.test.ts`.

### Public auth pages (`auth/…`)

| Route                  | Content                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth/sign-up`         | name, email, password (min 8, show/hide toggle), Google button (if enabled), link to sign-in. On success → `auth/check-email?email=…`                                    |
| `auth/check-email`     | "We sent you a link…", a "resend" button (`sendVerificationEmail`, then 60 s cooldown)                                                                                   |
| `auth/sign-in`         | email, password, "forgot password?", Google button. `?next=` is respected **only if it starts with `/<locale>/`** (open-redirect guard). Default target `/<locale>/app`. |
| `auth/forgot-password` | email → `requestPasswordReset({ email, redirectTo: "/<locale>/auth/reset-password" })` → always show the same "if the email exists we sent a link" message               |
| `auth/reset-password`  | reads `?token=`, new password + confirm → `resetPassword` → sign-in page with a success notice. Invalid/expired token → message + link to try again                      |

Error codes to translate (dictionary `auth.errors.<CODE>`, fallback `auth.errors.UNKNOWN`):
`INVALID_EMAIL_OR_PASSWORD`, `EMAIL_NOT_VERIFIED` (offer "resend link"), `USER_ALREADY_EXISTS`, `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`, `PASSWORD_TOO_SHORT`, `INVALID_EMAIL`, `INVALID_TOKEN`, **`DEVICE_LIMIT`** (explain the 2-device limit, link to the devices help in the FAQ, and "contact support"), **`ACCOUNT_SUSPENDED`**, `UNKNOWN`.

### Signed-in student area (`app/…`), inside `AppShell`

| Route            | Content                                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`            | "أهلًا {name}". If there's no profile yet, a card "Complete your profile" → `app/onboarding`. Placeholder card "Your courses will appear here" (courses come in S5).                                                                                                                             |
| `app/onboarding` | Step 1: stage (university / high school). Step 2 for university: university → branch (filtered by university) → major (text) → level (1–8). For high school: track → grade (10–12). Pre-filled when a profile exists. Saves with `saveMyProfile`; show field errors from `fields`. Then → `app`. |
| `app/devices`    | List from `loadMyDevices` (browser/OS parsed simply from user agent, first-seen date, "this device" badge). "Sign out this device" → `signOutDevice`. Text explaining the 2-device limit.                                                                                                        |

Any `app/*` page: not signed in → `requireUser` redirects to sign-in with `next`.

### Admin (`admin/users`), inside `AppShell`

- Only when `canEnterAdmin(user)`; otherwise `notFound()`.
- Table: name, email, verified, roles (chips), status, active devices, joined date. Search box (`?q=`), pagination (`?page=`). On mobile the table scrolls inside a box (`overflow-x-auto`).
- Row actions: "Reset devices" (confirm dialog), "Suspend"/"Activate", roles editor (checkboxes for the 5 roles, visible only to `super_admin`). Show the action result as a toast/inline message. Server errors `forbidden` etc. are translated.

### Header

When signed in, the public `Header` shows the user's first name linking to `/<locale>/app` instead of "sign in". The header is prerendered: put the user part in a small component inside `<Suspense>` with the "sign in" link as the fallback. Change `HeaderProps` only by adding an optional `userSlot?: ReactNode`.

## Dictionaries

Add `auth`, `app`, `admin` and `errors` blocks to `ar.json` and `en.json` (same keys in both). Egyptian Arabic, short, plain verbs ("ادخل", "اعمل حساب", "ابعت اللينك تاني").

## Tests

- **Unit:** none required beyond the slot list (logic lives in the backend, which has its tests).
- **E2E** `tests/e2e/auth.spec.ts`. Needs Postgres (`pnpm db:up && pnpm db:migrate && pnpm db:seed`). Add a helper `tests/e2e/support/mailbox.ts` that reads the latest `email_outbox` row for an address with the `postgres` package and `DATABASE_URL`, and extracts the link.
  1. Sign up (unique email per run) → check-email page → open the verification link → lands signed in on `/ar/app`.
  2. Onboarding as a university student → back on `/ar/app` without the "complete profile" card.
  3. Sign out → sign in → `/ar/app`.
  4. **Device limit:** sign in from 2 extra browser contexts (3 total) → the third shows the `DEVICE_LIMIT` message. Then on device 1, `app/devices` → sign out device 2 → the third context can sign in.
  5. Forgot password → link from mailbox → new password → sign in with it.
  6. `/ar/app` while signed out → redirected to sign-in with `next`, and after sign-in returns there.
  7. `/ar/admin/users` as a normal student → 404.
  8. All of the above at 375px (mobile project) without horizontal scroll and without console errors.
- To get an admin in E2E: set `SUPER_ADMIN_EMAILS` in the Playwright `webServer.env` to a fixed test email, sign that user up, and check the admin table shows users and "Reset devices" works.

## Do not touch

`src/server/**` (all backend), migrations, `drizzle.config.ts`, `package.json`/lockfile (no new dependencies), `.github/**`, `next.config.ts`, `src/proxy.ts`. If the backend is missing something you need, **stop and write it under "For Claude"** in `docs/PROJECT_STATUS.md`. Don't work around it in the UI.

## Definition of done

```bash
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm lint && pnpm format:check && pnpm typecheck
pnpm test && pnpm test:integration
pnpm build && pnpm test:e2e
```

Screenshots in the PR: `/ar/auth/sign-in` (mobile), `/ar/app/onboarding` (mobile), `/en/admin/users` (desktop).
Work-log line in `docs/PROJECT_STATUS.md`, PR titled `T-002: auth and account UI`, base `main` (or `sprint/s2-accounts` if that PR isn't merged yet). Don't merge.
