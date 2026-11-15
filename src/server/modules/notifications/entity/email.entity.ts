import { bigserial, index, pgTable, text } from "drizzle-orm/pg-core";
import { ts, createdAt } from "../../../common/columns.ts";

/* ───────────── Email ───────────── */
/**
 * Every email the platform sends is recorded here first, then delivered by the provider
 * (Resend) when configured. In development (no provider) this table is the mailbox.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    to: text("to").notNull(),
    kind: text("kind").notNull(),
    subject: text("subject").notNull(),
    text: text("text").notNull(),
    html: text("html").notNull(),
    provider: text("provider"),
    sentAt: ts("sent_at"),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("email_outbox_to_idx").on(t.to, t.createdAt)],
);
