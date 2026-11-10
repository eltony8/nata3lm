# نتعلم · Nata3lm

منصة تعليمية لطلاب الجامعات السعودية والقدرات والتحصيلي: فيديو وشرح تفاعلي واختبارات بتتصحح لوحدها.
Learning platform for Saudi university students and Qudurat/Tahsili: video, interactive lessons, self-grading exams.

## Run locally / التشغيل على جهازك

Requirements: Node 22+, pnpm 9, Docker Desktop.

```bash
cp .env.example .env.local
pnpm install
pnpm db:up && pnpm db:migrate
pnpm dev
```

Open http://localhost:3000.

## Checks / الاختبارات

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm test:integration
pnpm build && pnpm test:e2e
```

## Docs

- `docs/PROJECT_STATUS.md`: where the project stands
- `docs/PROJECT_REQUIREMENTS.md`: what we're building
- `docs/TECHNICAL_DECISIONS.md`: how and why
- `docs/THEME_SYSTEM_PLAN.md`: the multi-theme system
- `AGENTS.md`: rules for AI agents
