# T-008: Lesson editor UI (blocks, video, attachments, revisions)

> **للمالك:** دي الشاشة اللي المدرس بيكتب فيها الدرس: يضيف فقرات وكود ومعادلات وصور وأسئلة، ويحط الفيديو والملفات. ولو الكورس منشور، تعديلاته بتروح لك تراجعها الأول.

|              |                                                                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Assigned to  | Google Antigravity                                                                                                                                  |
| Branch       | `agent/t-008-lesson-editor` from `origin/main` **after T-004 and T-007 are merged** (reuses T-004's course editor and T-007's renderer for preview) |
| Requirements | FR-041, FR-044, FR-045                                                                                                                              |
| Reviewer     | Claude                                                                                                                                              |

## Backend you build on (don't change it)

- `loadLessonEditor(user, lessonId)` → `{ course, lesson (body, video), attachments, revisions, mode: "direct" | "revision" | "read_only" }`.
- Actions (`src/server/actions/lessons.ts`): `saveLessonContent(lessonId, { body, video }, note?)` → `{ mode: "saved" }` or `{ mode: "revision", revisionId }`; `startUpload` → browser `PUT` to `uploadUrl` with the same `Content-Type` → `finishUpload(fileId)`; `addAttachment`, `removeAttachment`; `decideRevision(revisionId, "approved" | "rejected", note)`; `loadPendingRevisions(user)`.
- Validation: `lessonBodySchema` from `src/lib/lesson-body.ts` (validate on the client before saving to show errors early; the server validates again). Video input: `parseVideoInput` from `src/lib/video.ts`.

## Screens

- `teach/courses/[id]/lessons/[lessonId]` (link from T-004's Structure tab):
  - **Block editor (no new dependencies):** a list of blocks; "add block" menu (paragraph, heading, list, code, math, image, callout, tabs, steps, check, video, html; viz/lab with a name select and a JSON props textarea for now); each block has a form editor, move up/down, delete. Inline text: a simple textarea per paragraph with a small toolbar for bold/italic/code/link that edits the inline array (keep it simple and accessible; a rich editor can come later).
  - **Preview** side by side (desktop) / tab (mobile) using T-007's `BlockRenderer`.
  - **Video:** paste a link → parsed preview, clear button.
  - **Images:** upload (`purpose: "image"`) → insert an image block with the returned `fileId`.
  - **Attachments:** upload (`purpose: "attachment"`), titles AR/EN, downloadable switch, remove.
  - **Save:** in `revision` mode the button says "ابعت التعديل للمراجعة" with a note field; show pending/decided revisions with the admin's notes. `read_only` → disabled with an explanation.
  - Unsaved-changes guard (beforeunload).
- `admin/revisions`: pending list → view (diff summary: block count, video change; preview with the renderer) → approve / reject (note required).

## Tests (E2E `tests/e2e/lesson-editor.spec.ts`)

1. Teacher on a draft course adds a heading, paragraph, code, check and a YouTube link, saves, reloads: content persists; the learner preview shows it.
2. Image upload inserts a working image; attachment upload with downloadable on/off.
3. Invalid input (e.g. check with no correct answer) shows an error before saving.
4. Published course: teacher's save creates a revision; admin rejects with a note → teacher sees it; resubmit → admin approves → the player shows the new content.
5. 375px no horizontal scroll, no console errors.

## Do not touch

`src/server/**`, migrations, `src/lib/lesson-body.ts`, `src/lib/video.ts`, `package.json` dependencies.

## Definition of done

All checks + screenshots (editor desktop, revision review mobile). Log file. PR `T-008: lesson editor`. Don't merge.
