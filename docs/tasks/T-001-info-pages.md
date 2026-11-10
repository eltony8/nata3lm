# T-001: Info pages (About, FAQ, Terms, Privacy, Refund policy)

> **للمالك:** دي مهمة Frontend لـ Antigravity. هيبني 5 صفحات معلومات بالعربي والإنجليزي بتصميم Bosla. مفيهاش قاعدة بيانات ولا أي حاجة حساسة. Claude هيراجع الـ PR قبل الـ merge، والنصوص القانونية لازم إنت كمان تراجعها.

|             |                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Assigned to | Google Antigravity (Gemini)                                                                                                          |
| Written by  | Claude, 2026-11-10                                                                                                                   |
| Branch      | `agent/t-001-info-pages`, created from `main` **after PR #1 is merged** (if it isn't merged yet, branch from `sprint/s1-foundation`) |
| Size        | Small/medium: about 15 new files, 5 small edits                                                                                      |
| Reviewer    | Claude (code), owner (wording of legal pages)                                                                                        |

## Why

The footer already links to `/about`, `/terms`, `/privacy` and `/refund-policy`, and today they all show the 404 page. Students also need a FAQ before they pay. These pages are static (no DB), so they are a safe first frontend task.

## What to build

### 1. A new theme slot: `InfoPage`

Pages render through theme slots (see `AGENTS.md` §3 rule 5 and §4).

In `src/themes/contracts.ts` add:

```ts
export type InfoSection = { id: string; heading: string; paragraphs: string[]; bullets?: string[] };
export type FaqItem = { id: string; question: string; answer: string };
export type InfoPageProps = SlotBase & {
  title: string;
  intro: string;
  /** Shown as "آخر تحديث" / "Last updated". Optional (About has none). */
  updated?: string;
  sections: InfoSection[];
  faq?: FaqItem[];
};
```

Add `InfoPage: ComponentType<InfoPageProps>;` to `ThemeSlots`, and add `"InfoPage"` to the list checked in `tests/unit/themes.test.ts` ("every theme resolves to a full set of slots").

### 2. Bosla implementation: `src/themes/bosla/components/InfoPage.tsx`

Register it in `src/themes/bosla/index.ts`.

- **Desktop (≥ 1024px):** two columns. The **table of contents** is a sticky `<nav aria-label=…>` on the start side (right in Arabic, left in English, so use `start`/`end` and logical properties only). Each section is a `<section id={section.id}>` with an `<h2>`.
- **Mobile:** one column. The TOC becomes a `<details>` box above the content, collapsed by default.
- **Page header:** a band like the hero, with the blueprint grid background (copy the `backgroundImage` pattern from `Hero.tsx`), the `<h1>` title, the intro paragraph, and the optional "updated" line in `text-muted`.
- **FAQ:** when `faq` is set, render each item as `<details>` / `<summary>` (summary ≥ 44px tall, chevron icon as inline SVG with `aria-hidden`), inside a `<section id="faq">` with an `<h2>`.
- Readable text: `max-w-[72ch]`, `leading-[1.9]` for Arabic.
- **Styling:** only token utilities (`bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-primary-soft`, `text-signal-ink`, `rounded-[var(--radius-card)]` …). **No raw hex colors.** Copy the look from the existing Bosla components.
- No client components are needed (`<details>` works without JS).

### 3. Content files: `src/content/pages/`

One file per page per locale, typed:

```
src/content/pages/types.ts        export type InfoContent = { title; intro; updated?; sections: InfoSection[]; faq?: FaqItem[] }
src/content/pages/about.ar.ts     export const about: InfoContent = { … }
src/content/pages/about.en.ts
src/content/pages/faq.ar.ts  faq.en.ts
src/content/pages/terms.ar.ts  terms.en.ts
src/content/pages/privacy.ar.ts  privacy.en.ts
src/content/pages/refund.ar.ts  refund.en.ts
src/content/pages/index.ts        getInfoContent(page: InfoPageId, locale: Locale): InfoContent
```

**Rule:** the AR and EN version of a page have the **same section ids in the same order** (and the same FAQ ids). A unit test checks this (step 6).

**Language:** Arabic in **Egyptian Arabic**, short and plain, the way the rest of the site talks (read `src/i18n/dictionaries/ar.json` for the tone). Technical terms stay English. The English version means the same thing; it's not a word-for-word translation.

Content to write (facts come from `docs/PROJECT_REQUIREMENTS.md`, don't invent others):

- **About (`about`):** what Nata3lm is (video + interactive written explanation for Saudi university subjects, Qudurat and Tahsili). Who it's for. How studying works (watch → read and try → test yourself). Teachers are added and reviewed by the platform. **No invented numbers, testimonials or partner names.**
- **FAQ (`faq`), 8–10 items:**
  - Which universities and subjects are covered?
  - Is there a free lesson?
  - How do I pay? (bank transfer + receipt upload, activation code, manual activation; online card payment "coming soon")
  - Can I pay in installments? (3 installments; if one is late after the grace period the subject locks until it's paid)
  - How long do I keep access? (term subject until the term ends; lifetime course; single lecture)
  - On how many devices can I use my account? (2)
  - Can I download the files? (depends on the file; files carry your email as a watermark)
  - What if I want a refund? (link to the refund policy)
  - How do I ask the teacher a question? (questions under each lesson)
  - Is it in Arabic or English? (Arabic explanation, English technical terms and exam-style English questions)
- **Terms (`terms`), sections:** the account (one person, accurate info, keep your password safe), account sharing and the 2-device limit, content ownership (no recording, re-uploading or sharing of videos/files), payments and installments (the lock rule), acceptable use (no cheating tools, respectful Q&A), changes to the service, contact.
- **Privacy (`privacy`), sections:** what we collect (name, email, university/branch/major or track, progress, payments records, device list for the limit); why; what we **don't** do (no ad trackers, no selling data; analytics are cookieless); where data is stored; how long; your rights (access, correction, deletion request); contact. Mention the Saudi Personal Data Protection Law (PDPL) by name only, without legal claims.
- **Refund (`refund`), sections:** the rule (request within **7 days** of purchase **and** less than **20%** of the content consumed); how to request it (from "My payments"); review by the admin; how the money is returned (same method, manually); what is not refundable (after the window, activation codes already redeemed by someone else, installments already overdue); contact.

Set `updated: "10 نوفمبر 2026"` / `"10 November 2026"` on terms, privacy and refund.

### 4. Routes

Create these 5 pages. Each one reads its content via `getInfoContent`, gets slots via `loadSlots(theme.id)` and renders `Header`, `<main id="main">` + `InfoPage`, and `Footer`, **exactly like `src/app/[locale]/page.tsx`** (copy its structure).

```
src/app/[locale]/about/page.tsx
src/app/[locale]/faq/page.tsx
src/app/[locale]/terms/page.tsx
src/app/[locale]/privacy/page.tsx
src/app/[locale]/refund-policy/page.tsx
```

- Each page exports `generateMetadata` returning `{ title: content.title, description: content.intro }`.
- The language switch (`alternateHref`) must point to the **same page** in the other locale (e.g. `/en/terms`), not the home page.
- Unknown locale → `notFound()` (same check as the home page).

### 5. Small edits

- `src/lib/site-links.ts`: add a FAQ link to `footer` (before "terms"), with the label from the dictionaries.
- `src/i18n/dictionaries/ar.json` and `en.json`: add `footer.links.faq` (`"الأسئلة الشائعة"` / `"FAQ"`) and an `info` block: `{ "toc": "في الصفحة دي" / "On this page", "updated": "آخر تحديث" / "Last updated", "faqTitle": "أسئلة شائعة" / "Frequently asked questions" }`. Both files must keep the **same keys**.

### 6. Tests

- **Unit:** `tests/unit/info-pages.test.ts`
  - every page has AR and EN content;
  - section ids and FAQ ids match between AR and EN, in order;
  - ids are unique and match `/^[a-z0-9-]+$/`;
  - no empty `title`, `intro`, `heading`, paragraph or answer.
- **E2E:** `tests/e2e/info-pages.spec.ts`. For each of the 5 pages, in `/ar` and `/en`, check:
  - the status is 200 and the `<h1>` shows the page title;
  - the TOC links work (click the second TOC entry; the URL hash changes to that section id);
  - no horizontal scroll (use the same helper as `home.spec.ts`);
  - no console errors;
  - on the FAQ page, opening one question shows its answer;
  - from `/ar/terms`, the language switch goes to `/en/terms`.

## Do not touch

- `src/server/**`, `src/themes/registry.ts`, `src/themes/options.ts`, `src/themes/resolve.ts`, `src/app/[locale]/layout.tsx`, `src/proxy.ts`, `next.config.ts`, `package.json` / `pnpm-lock.yaml` (**no new dependencies**), `.github/**`, `drizzle.config.ts`, migrations.
- Don't change existing Bosla components except registering `InfoPage` in `index.ts`.
- Don't disable lint rules or skip tests.

## Definition of done (run all, paste the results in the PR)

```bash
pnpm db:up && pnpm db:migrate     # Docker Desktop must be running
pnpm lint && pnpm format:check && pnpm typecheck
pnpm test && pnpm test:integration
pnpm build && pnpm test:e2e
```

Also open each page at 375px and 1280px in both languages and attach 2 screenshots to the PR: `/ar/terms` mobile and `/en/faq` desktop.

Then:

1. Add one line to **Work log** in `docs/PROJECT_STATUS.md`: `- 2026-11-xx · Antigravity (Gemini) · T-001 info pages · files: … · checks: lint ✓ format ✓ typecheck ✓ unit ✓ integration ✓ build ✓ e2e ✓ · notes: …`.
2. Set the T-001 row in **Delegated tasks** to `🟡 PR open` with the PR link.
3. Commit (English, imperative, says why), push `agent/t-001-info-pages`, and open a PR to `main` titled `T-001: info pages (about, FAQ, terms, privacy, refund)`. **Don't merge.**
