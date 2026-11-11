# T-013: Engagement UI (progress, my learning, favorites, history, lesson Q&A, notifications)

> **للمالك:** الشاشات اللي بتخلّي الطالب يكمّل من مكان ما وقف، ويحفظ الدروس المفضلة، ويسأل تحت الدرس، ويوصله جرس إشعارات وإيميل وإشعار على الموبايل.

|              |                                                        |
| ------------ | ------------------------------------------------------ |
| Assigned to  | Google Antigravity                                     |
| Branch       | `develop` (one working copy)                           |
| Requirements | FR-090, FR-091, FR-092, FR-093, FR-094, FR-106         |
| Theme        | Build and screenshot in **Console** first (T-012)      |
| Reviewer     | Claude                                                 |
| Depends on   | T-007 (lesson player route `/learn/[course]/[lesson]`) |

## Backend (done, do not change it)

- Actions `src/server/actions/engagement.ts`:
  - `saveProgress(lessonId, { positionSec?, watchedSec?, videoBps?, readBps?, checkPassed?, complete? })` → `{ completed, videoBps, readBps, positionSec }`. Bps = basis points (0–10000).
  - `setFavorite(lessonId, on)`, `clearHistory()`.
  - `askQuestion(lessonId, body)`, `answerQuestion(questionId, body)`, `setQaHidden({ target: "question" | "answer", id, hidden })`.
  - `listNotifications({ before?, unreadOnly? })` → `{ items, nextBefore, unread }`, `markNotificationsRead(ids?)` (no ids = all), `saveNotificationPrefs([{ kind, email, push }])`.
  - `savePushSubscription(subscription.toJSON())`, `removePushSubscription(endpoint)`.
  - `broadcast({ audience: { type: "all" } | { type: "course", courseId } | { type: "university", universityId }, titleAr, titleEn, bodyAr?, bodyEn?, link? })` (admins).
- Loaders `src/server/loaders/engagement.ts`: `loadMyLearning`, `loadCourseProgress`, `loadHistory`, `loadFavorites`, `loadIsFavorite`, `loadLessonQuestions` (throws `ForbiddenError` without access), `loadQaInbox`, `loadNotifications`, `loadUnreadCount`, `loadNotificationPrefs`, `loadVapidPublicKey`.
- Errors: `qa.too_many` (20 questions a day), `qa.hidden`, plus the usual `forbidden | invalid | unauthenticated`.
- A notification `link` is a path **without** the locale (`/app/payments`, `/learn/<course>/<lesson>#q-<id>`): prefix the current locale.

## Screens

1. **Lesson player (T-007 page):**
   - Video: every 15 s while playing, call `saveProgress` with `positionSec`, `watchedSec` (seconds actually played since the last call, ≤ 120) and `videoBps` (furthest point ÷ duration). Also on pause and on `pagehide`. Resume from `positionSec` (`loadCourseProgress`).
   - Text: `readBps` from scroll depth (at most every 15 s). Check passed → `checkPassed: true`.
   - "اتعلمت الدرس ده" button → `complete: true`.
   - Outline: a tick on completed lessons and the course %.
   - Favorite toggle (star, `aria-pressed`).
   - **Q&A section** (`id="q-<questionId>"` on each question so links scroll to it): list, ask form, staff badge on staff answers, "hide" for moderators (`canModerate`), "your question" badge. Signed out or not enrolled → a box "اشترك عشان تسأل" instead of the form (catch the forbidden error).
2. **`/app/learning`** ("موادي"): cards from `loadMyLearning` with %, "كمّل" → the continue lesson, locked badge (link to `/app/payments`), course group link when present (FR-094). Empty state → catalog.
3. **`/app/favorites`** and **`/app/history`** (with "امسح السجل").
4. **Bell** in the header (all themes): unread badge (`loadUnreadCount`), panel with the latest 20, "علّم الكل كمقروء", click → mark read + go to the link. `aria-live="polite"` on the count. Page `/app/notifications` with "load more" (`nextBefore`).
5. **`/app/settings/notifications`**: kinds × email/push switches; "فعّل الإشعارات على الجهاز ده" → `Notification.requestPermission()` → `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: <VAPID public key> })` → `savePushSubscription`. Hide the push column when `loadVapidPublicKey()` is null.
6. **Service worker** `public/sw.js` (your folder): handle `push` (show `title`, `body`, `tag`, icon) and `notificationclick` (focus or open `url`). Register it once on the client (`navigator.serviceWorker.register("/sw.js")`). Keep it tiny; offline caching comes in S11.
7. **`/teach/questions`** (teachers, assistants, admins): `loadQaInbox`, oldest first; each opens the lesson at `#q-<id>` to answer.
8. **`/admin/broadcast`**: audience picker (all / course / university), AR+EN title and body, optional link, confirm dialog naming the audience, result "اتبعت لـ N".

## Tests (E2E `tests/e2e/engagement.spec.ts`)

1. Enrolled student opens a lesson; "اتعلمت الدرس ده" → reload shows the tick; `/app/learning` shows the % and "كمّل" opens the right lesson.
2. Favorite on/off shows in `/app/favorites`.
3. Student asks → teacher sees it in `/teach/questions` → answers → the student's bell shows 1 unread → click goes to `#q-…`.
4. Admin broadcast to the course → the student sees it in the bell.
5. 375 px, AR and EN, no console errors, axe has no serious violations.

## Definition of done

All checks. Log `docs/log/YYYY-MM-DD-antigravity-t-013.md`. Commit your files on `develop` and push. No PR.
