# Nata3lm documentation

> **للمالك:** ابدأ من هنا. الجدول بيقولك كل ملف فيه إيه، وبترتيب قراءته.

## Reading order

| #   | File                                                                                             | What it holds                                                                     | Status                                                              |
| --- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | [PROJECT_STATUS.md](PROJECT_STATUS.md)                                                           | Where the project stands, sprints, delegated tasks                                | Live                                                                |
| 2   | [requirements/REQUIREMENTS.md](requirements/REQUIREMENTS.md)                                     | Business requirements, business rules, FR, NFR, user stories, acceptance criteria | Approved v1.0 (2026-11-10)                                          |
| 3   | [requirements/DOMAIN_MODEL.md](requirements/DOMAIN_MODEL.md)                                     | Entities, lifecycles, invariants, data retention                                  | Approved v1.0                                                       |
| 4   | [requirements/ARCHITECTURE.md](requirements/ARCHITECTURE.md)                                     | System context, containers, cross-cutting rules, ADR-001 to ADR-013, risks        | Approved v1.0                                                       |
| 5   | [diagrams/](diagrams/README.md)                                                                  | Mermaid sources: C4, ERD, state machines, sequences                               | Approved v1.0                                                       |
| 6   | [requirements/TRACEABILITY_MATRIX.md](requirements/TRACEABILITY_MATRIX.md)                       | Requirement → design → test, with coverage and gaps                               | v1.0                                                                |
| 7   | [requirements/ASSUMPTIONS_AND_OPEN_QUESTIONS.md](requirements/ASSUMPTIONS_AND_OPEN_QUESTIONS.md) | Approved assumptions, open questions                                              | Live                                                                |
| 8   | [TECHNICAL_DECISIONS.md](TECHNICAL_DECISIONS.md)                                                 | Stack table, folder structure, cost estimate, decision log                        | Live                                                                |
| 9   | [THEME_SYSTEM_PLAN.md](THEME_SYSTEM_PLAN.md)                                                     | Multi-theme system                                                                | Approved                                                            |
| 10  | [tasks/QUEUE.md](tasks/QUEUE.md)                                                                 | Task queue for other agents                                                       | Live                                                                |
| —   | [PROJECT_REQUIREMENTS.md](PROJECT_REQUIREMENTS.md)                                               | Sprint 0 requirements                                                             | **Superseded** by `requirements/REQUIREMENTS.md` (kept for history) |

## Change rule

An approved requirement, rule, model or ADR changes only after an impact analysis and the owner's approval. Record the change in the file's change history and in `TECHNICAL_DECISIONS.md` → Decision log.

## Approval record

- Phase 1 (discovery and scope), Phase 2 (requirements), Phase 3 (domain model), Phase 4 (architecture): approved explicitly by the owner on 2026-11-10.
- Phases 5–8 (diagrams, traceability, final package): pre-approved by the owner on 2026-11-10 ("اعتمد اي حاجة هتعملها") while away; open for review in the docs PR.

## Work log convention (from 2026-11-10)

To stop merge conflicts on `PROJECT_STATUS.md`, each agent writes **one new file per task** in `docs/log/`: `docs/log/YYYY-MM-DD-<agent>-<task>.md` (date, agent, what, files, checks, notes). `PROJECT_STATUS.md` keeps the sprint table and links; Claude summarizes the logs there.
