import { bigserial, index, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { ts } from "../../../common/columns.ts";

/* ───────────── Settings & audit ───────────── */
/**
 * Central key/value settings (active theme, theme overrides, grace days, …).
 * Values are validated by the service that owns each key; never read raw JSON in a page.
 */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  // Actor id (a user id, or "system"); no FK so history survives user deletion.
  updatedBy: text("updated_by"),
});

/** Every sensitive change writes one row here, in the same transaction as the change. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("audit_log_entity_idx").on(t.entity, t.entityId)],
);
