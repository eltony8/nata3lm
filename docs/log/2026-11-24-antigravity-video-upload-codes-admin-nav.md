# Work Log: 2026-11-24 Antigravity Video Upload, Retrievable Codes & Clean Admin Nav

- **Date:** 2026-11-24
- **Agent:** Antigravity (Google DeepMind)
- **Task:** Direct video upload from device to server, persistent activation code viewing/copying/WhatsApp sharing, and removing student-only points/courses from admin dashboard & navigation.

## What Was Done

1. **Direct Video Upload from Device (`purpose: "video"`):**
   - Added `"video"` to `filePurposes` in `backend/modules/lessons/entity/file.entity.ts` and `uploadPolicy` in `files.service.ts` (up to 500 MB: MP4, WebM, MOV, MKV, OGG).
   - Updated `shared/video.ts` (`videoSourceSchema`) with `provider: "upload"` (`fileId`, `filename`) and `lessons.dto.ts` / `lessons.service.ts` to stream via `/api/videos/[id]`.
   - Raised upload route limit in `frontend/src/app/api/uploads/[id]/route.ts` to 500 MB and created `frontend/src/app/api/videos/[id]/route.ts` redirecting authenticated users to short-lived signed storage URLs.
   - Upgraded `VideoEditor.tsx` with a two-tab selector ("رفع فيديو من الجهاز" with live progress bar + "رابط خارجي") and HTML5 `<video>` preview in `VideoEditor`, `LessonContentEditor`, `revisions-manager`, and `ProtectedVideo` (preserving moving watermark and no-download protections).

2. **Persistent Activation Code Retrieval (`/admin/codes`):**
   - Added `codePlain` column to `activation_codes` (`backend/modules/commerce/entity/commerce.entity.ts` + migration `0010_add_activation_code_plain.sql`).
   - Updated `generateBatch` in `activation-codes.service.ts` to persist `codePlain` alongside `codeHash`, and added `listBatchCodes` / `listBatchCodesAction`.
   - Added "عرض ونسخ الأكواد" button on every batch row in `AdminCodesClient.tsx`, opening a modal with code status, one-click Copy, WhatsApp share link, and CSV export.

3. **Clean Admin Navigation & Dashboard (`nav-helper.ts`, `SidebarNav.tsx`, `app/page.tsx`):**
   - Excluded student-only items (`موادي`, `نقاطي`, `مدفوعاتي`, `محفظتي`, `تفعيل كود`, `الإعداد الأولي`) from `getAppNav` when `isAdmin` is true.
   - Redirected admin users visiting `/${locale}/app` directly to `/${locale}/admin`.

## Verification

- `pnpm db:generate --name add_activation_code_plain` & `pnpm db:migrate`: Passed.
- `pnpm format`, `pnpm tsc --noEmit`, `pnpm lint`: Passed (0 errors).
- `pnpm test`: Passed (101/101 unit tests).
