# 2026-11-12 · Claude (Opus 5.5) · S9 engagement backend

**Requirements:** FR-090, FR-091, FR-092 (RULE-013), FR-093, FR-106 (broadcast, pulled forward from S10).

## What

- Migration `0007_engagement`: `lesson_progress.position_sec` + `last_viewed_at` (history index), `favorites`, `lesson_questions`, `lesson_answers`, `notifications` (in-app rows with email/push delivery states), `notification_prefs`, `push_subscriptions`.
- `services/engagement.ts`: progress (shares only grow; done = video ≥ 90% and text ≥ 90% or check passed, or "mark done"), course progress + "continue" lesson, my learning (group link only while active), history, favorites.
- `services/qa.ts`: ask (enrolled students and staff, 20 a day), answer (staff; the author can follow up, which reopens it), hide/unhide (staff, audited), staff inbox.
- `services/notifications.ts`: `notify` inside the event's transaction, bell (list, unread, mark read), per-kind email/push preferences, push subscriptions, `deliverPending` (claims rows with `FOR UPDATE SKIP LOCKED`, never sends twice, drops 404/410 subscriptions), broadcast.
- `services/notify-events.ts`: texts for payment approved/rejected (incl. Moyasar and manual activation), installment reminder (replaces the direct email), lock, unlock, refund decision, assignment graded, quiz/exam published, new lesson in a published course.
- `integrations/push.ts` (web-push 3.6.7, VAPID env vars in `.env.example`); worker job `notifications.deliver` every minute.
- Actions `actions/engagement.ts`, loaders `loaders/engagement.ts`, error `qa.*` in `ActionResult`.
- UI brief `docs/tasks/T-013-engagement-ui.md` queued.

## Checks

- unit ✓ (43) · integration ✓ (78, incl. 12 new in `tests/integration/engagement.test.ts`) · eslint ✓ (`src/server`, `tests/integration`) · prettier ✓
- `tsc --noEmit`: my files are clean; the only error is in `src/components/lesson/BlockRenderer.tsx` (Antigravity's uncommitted T-007 work).
- `pnpm build` not run for the same reason (the shared working copy has T-007 files in progress).

## Notes

- New dependency: `web-push` 3.6.7 (+ `@types/web-push`).
- Push needs `public/sw.js` (Antigravity's folder): spec in T-013.
