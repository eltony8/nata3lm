# 2026-11-15 · Claude (Opus 5.5) · T-008 review, full test pass, fixes

## T-008 (lesson editor) review

Covered by Antigravity's `ebf5e54`: block editor (all block types incl. viz/lab JSON), preview, video link, image and attachment upload (with `Content-Type`), client validation with `lessonBodySchema`, revision mode with a required note, read-only mode, unsaved-changes guard, admin revisions page with a required reject note.

Found and fixed:

- **The teacher never saw why an edit was rejected:** the page passed DB rows to the editor with `as unknown as`, and the editor read `adminNote` while the column is `decisionNote`. Mapped explicitly (no cast).
- No E2E existed: wrote `tests/e2e/lesson-editor.spec.ts` (draft save → reload → learner sees it; published course → revision → admin rejects with a note → teacher sees it → resubmit → approve → player updates). 4/4.

Still open for Antigravity: the editor UI is Arabic-only; block headers are clickable `div`s (not keyboard-accessible buttons); raw error codes are shown on failed saves.

## Other fixes from the full E2E pass

- **LearnX had no navigation on phones** (sidebar only from `lg`, no menu): added `MobileMenu` (menu button "افتح القائمة" → side panel with the nav, admin links and sign out) to the LearnX app header and public header.
- LearnX's locked "next lesson" was a `span`; now a link to the course page with `data-locked`, like the other themes.
- Students never saw why a bank-transfer receipt was rejected (FR-074): rejected receipts and reasons now show on `/app/payments`.
- Course editor tabs (5 now) overflowed on phones and blocked clicks below them: the tab row scrolls sideways.
- Local storage: the owner's other project (`D:\work\Nata3lm-z`) runs its own SeaweedFS on 8333 with auth; ours now runs on `S3_PORT=8334` (`docker-compose.dev.yml` takes `S3_PORT`; `.env.local` points at 8334).
- Docker Desktop had stopped twice (machine restarts); restarted it and the dev services.

(The first four landed in Antigravity's commit `42d4f2a`, which picked up my uncommitted files; the tab fix is in this commit.)
