# 2026-11-18 · Claude · Waha theme (new default look)

Owner request: make the platform look and work like the Figma file "Elearning Website design (LMS)".

## What changed

- New theme `frontend/src/themes/waha` (default in `shared/themes.ts`): mint page, deep green rounded
  panels, green actions, lime accent, geometric shapes, ringed heading words.
- Own versions of Header, Hero, TrackList, CourseCard, CatalogHeader and CourseLanding. App, auth,
  lesson and info pages reuse Sama's layouts and take the colors from the tokens.
- `.waha-on-deep` re-scopes the color tokens so shared page content is readable on a green panel.
- Home page steps are now outlined cards with one action each.
- Sama and the other themes stay available in Admin → Themes.

## Licensing note

The Figma file links to a paid kit (Creative Market lists personal, commercial and extended licenses).
This theme follows the visual direction only: none of the kit's images, text, icons or name are used.
The owner should buy the commercial license if an exact copy of the kit is wanted.

## Not built

The kit's blog, mentors page, newsletter, testimonials and partner logos: the platform has no such
feature or real data yet.

## Checks

tsc ✓ · eslint 0 errors ✓ · prettier ✓ · vitest 219/219 ✓ · Playwright 140 passed, 2 skipped ✓ · build ✓

## Follow-up (2026-11-19): photos, video, motion

- Photos and a short typing-code video from Pexels (free for commercial use; list in
  `docs/MEDIA_CREDITS.md`). They show study objects, not people.
- Track cards and subject cards use the photos; the hero card and a home section play the video
  muted, only while on screen, never with reduced motion (`components/site/AmbientVideo.tsx`).
- Waha footer: curved top, drifting shapes, social links from Admin → Site settings, back to top.
- Header turns white with a shadow after scrolling; links get a growing underline.
- Motion: hover lift, image zoom, button shine, hero entrance, floating shapes, a topics strip,
  sections that rise in on scroll. Transform and opacity only; all off with reduced motion, and
  scroll effects only where the browser supports them (content is never hidden otherwise).
- Fixes found while checking signed-in screens: wallet, top-up and package screens used classes that
  do not exist (white buttons on white); the app sidebar always highlighted Home.

Checks: tsc ✓ · eslint 0 errors ✓ · prettier ✓ · vitest 219/219 ✓ (the notifications test needs an
empty outbox; E2E runs leave pending rows) · Playwright 140 passed, 2 skipped ✓ · build ✓ ·
browser check at 1440 and 375: no horizontal scroll, all images load, video plays, no console errors.
