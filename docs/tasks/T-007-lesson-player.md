# T-007: Lesson player UI

> **للمالك:** دي الصفحة اللي الطالب بيتفرج ويذاكر فيها: الفيديو، والشرح المكتوب، والملفات، وقايمة الدروس، والدرس اللي قبله واللي بعده. والدرس المجاني بيتفتح لأي حد من غير تسجيل دخول.

|              |                                                                          |
| ------------ | ------------------------------------------------------------------------ |
| Assigned to  | Google Antigravity                                                       |
| Branch       | `agent/t-007-lesson-player` from `origin/main` **after PR #9 is merged** |
| Requirements | FR-046, RULE-012, US-008 / AC-019, NFR-010, NFR-011                      |
| Reviewer     | Claude                                                                   |

## Backend you build on (don't change it)

- `loadLessonPlayer(courseSlug, lessonSlug)` in `src/server/loaders/lessons.ts` → `{ status: "not_found" | "locked" | "ok" }`. Request-time: render inside `<Suspense>`.
- `ok.data`: `course`, `lesson`, `body` (validated blocks, `src/lib/lesson-body.ts`), `images` (fileId → signed URL), `playback` (`{ kind: "embed", provider, url }` or `unavailable`), `attachments`, `outline` (units → lessons with `locked`, `current`), `prev`/`next` (`slug`, `locked`), `access`, `canInteract`.
- `locked`: titles only + `signInRequired`. Show a paywall: sign in (if needed) and a link to the course page ("الاشتراك من صفحة المادة"; checkout arrives in S5).
- Attachments: server action `getAttachmentUrl(attachmentId, "view" | "download")` → open the returned URL in a new tab. Show the download button only when `downloadable`.

## Page

Route `src/app/[locale]/learn/[course]/[lesson]/page.tsx`, themed through a new slot **`LessonLayout`** (`{ outline, children, prevHref?, nextHref? }` + the usual base props) implemented in **Bosla** (and Market/Console if they're merged when you start: implement it there too).

- **Video:** responsive 16:9 `<iframe>` with `title`, `allow="encrypted-media; fullscreen; picture-in-picture"`, `referrerPolicy="strict-origin-when-cross-origin"`, `loading="lazy"`; `unavailable` → a short message.
- **Body renderer** `src/components/lesson/BlockRenderer.tsx`: one component per block type. Text inline marks (`bold`, `italic`, `code`, `ltr` → `<bdi>`, `href`: internal links with `<Link>`, external with `rel="noopener noreferrer"`). Code: `dir="ltr"`, monospace, copy button. Math: KaTeX 0.16 (**allowed new dependency: `katex@0.16`**; render on the server with `katex.renderToString({ throwOnError: false })`). Image: `<img src={images[fileId]} alt>` (locale alt). Callout variants. Tabs/steps (accessible tabs: `role="tablist"`). **Check**: client component, English prompt, options, "اتأكد" button, then Arabic meaning + explanation; when `canInteract` is false show "سجّل دخول عشان تحل" instead of the button. **HTML block**: `<iframe sandbox="allow-scripts" srcDoc={html}>` (never `allow-same-origin`), auto height capped. **viz/lab**: a placeholder card "التفاعل ده هيتفعّل قريبًا" for now (widgets are T-009).
- **Outline** sidebar (desktop) / collapsible (mobile): units and lessons, current highlighted, lock icon on locked ones, free badge.
- **Prev/next** buttons; a locked next shows a lock and links to the course page.
- Course landing (T-003 page): link free-preview lessons to `/learn/...`.

## Tests (E2E `tests/e2e/lesson-player.spec.ts`)

Needs demo content: add **one script** `scripts/seed-demo-lessons.mts` (allowed) that fills `demo-data-structures` lessons with bodies covering every block type and a YouTube video, using the same pattern as `scripts/seed-demo.mts`; add `pnpm db:seed:demo-lessons` and run it in CI after `db:seed:demo`.

1. Signed out: open the free preview lesson → video iframe + body render; the check asks to sign in; next (paid) shows the lock.
2. Signed out: open a paid lesson → paywall, no body text in the page.
3. Signed in with an enrollment (insert one in the test via SQL, like the mailbox helper does) → paid lesson opens, outline shows no locks.
4. Check block: wrong answer then right answer shows the explanation.
5. 375px no horizontal scroll (code blocks scroll inside), no console errors (ignore third-party iframe errors by filtering the page's own origin).

## Do not touch

`src/server/**`, migrations, `src/lib/lesson-body.ts`, `src/lib/video.ts`. New dependency: only `katex@0.16` (+ its types if needed).

## Definition of done

All checks + screenshots (lesson mobile, paywall desktop). Log file in `docs/log/`. PR `T-007: lesson player`. Don't merge.
