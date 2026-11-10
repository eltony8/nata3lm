# Diagrams

Editable Mermaid sources. GitHub renders them in markdown when wrapped in a `mermaid` code block; open the `.mmd` file in any Mermaid editor to view.

All 9 files were parsed successfully with Mermaid 11.4.1 on 2026-11-10.

| File                       | Shows                                                         | Answers                                           |
| -------------------------- | ------------------------------------------------------------- | ------------------------------------------------- |
| `c4-context.mmd`           | People and external systems                                   | Who uses the platform, what it depends on         |
| `c4-containers.mmd`        | web, worker, Postgres, storage, Umami, external services      | What gets deployed and who talks to whom          |
| `erd-commerce.mmd`         | Products, orders, installments, payments, enrollments, ledger | How a payment turns into access and money owed    |
| `state-enrollment.mmd`     | Enrollment states                                             | When a student has, loses or regains access       |
| `state-installment.mmd`    | Installment states                                            | How reminders, overdue and locking work           |
| `seq-bank-transfer.mmd`    | Buying with a bank transfer, approve/reject                   | Who does what, in which order, in one transaction |
| `seq-installment-lock.mmd` | The daily installment job                                     | How locking happens without a person              |
| `seq-timed-exam.mmd`       | A timed exam from start to grade                              | Why answers never reach the browser early         |
| `seq-course-publish.mmd`   | Teacher draft → review → publish                              | The review loop built in S3                       |

Identity and catalog tables are not drawn again: their source of truth is `src/server/db/schema.ts`.
