# 2026-11-10 · Claude (Opus 5.5) · S4 backend: lessons, video, files, access

**Requirements:** FR-040, FR-041 (schema), FR-043 (block names), FR-044, FR-045, FR-046, RULE-012, NFR-006, NFR-007.

**What**

- Tables: `enrollments` (minimal, extended in S5; one active per user/course), `files`, `attachments`, `lesson_revisions` (migration `0003`).
- `VideoSource` (YouTube, Google Drive, Bunny) stored as ids only; paste-link parser; Bunny token-signed embed URLs (10 min).
- Lesson body: versioned block schema (paragraph, heading, list, code, math, image, callout, check, viz, lab, video, sandboxed html; tabs and steps as one-level containers), safe links only.
- Files: signed PUT upload with fixed type and size, confirm step checks the object, per-purpose limits; signed GET (10 min); PDFs watermarked per viewer (cached copy).
- Lessons: direct save for admins and a draft's teacher; a published course's teacher creates a revision for admin approval; attachments with view-only/downloadable; one access rule (admin, staff, free preview for anyone, active enrollment); player payload with outline, prev/next, locked flags; locked lessons return titles only.
- Dev storage: SeaweedFS (S3 API) in `docker-compose.dev.yml` and CI (MinIO no longer publishes public images).

**Checks:** lint ✓ format ✓ typecheck ✓ unit ✓ (30) integration ✓ (39, real Postgres + S3) build ✓ e2e ✓ (58)

**Not done (next):** FR-042 MDX/HTML import converter; UI (player, editor, ported widgets) → queued as T-007/T-008.
