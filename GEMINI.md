# GEMINI.md (Google Antigravity / Gemini)

1. Read [`AGENTS.md`](AGENTS.md): project rules, commands, architecture, definition of done.
2. Your work comes from the queue [`docs/tasks/QUEUE.md`](docs/tasks/QUEUE.md). Always read the **latest** version from GitHub (`git fetch origin && git show origin/main:docs/tasks/QUEUE.md`) and follow its loop: take the first `ready` task, do it, open the PR, then read the queue again.
3. Do **only** that task, exactly as its brief says. Its "Do not touch" list is strict.
4. Run every check in the brief. Then write your log as a **new file** `docs/log/YYYY-MM-DD-antigravity-<task>.md` (not in `PROJECT_STATUS.md`), push your branch and **open the PR with `gh pr create`** (check that it exists with `gh pr list`). Don't merge.
5. Blocked, unsure, or a check fails and the fix isn't obvious: stop, write it under **For Claude** in `docs/PROJECT_STATUS.md`, push what you have, and say so in the PR. Never disable a lint rule, skip a test or delete a test to make it pass.
