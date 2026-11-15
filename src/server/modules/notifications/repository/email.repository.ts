import { eq } from "drizzle-orm";
import { emailOutbox } from "@/server/db/schema";
import type { Executor } from "@/server/common/executor";

/** The email outbox: every email is recorded before delivery (in development it is the mailbox). */
export const emailRepository = {
  async insert(db: Executor, email: { to: string; kind: string; subject: string; text: string; html: string }) {
    const [row] = await db.insert(emailOutbox).values(email).returning({ id: emailOutbox.id });
    return row.id;
  },

  async markSent(db: Executor, id: number, provider: string) {
    await db.update(emailOutbox).set({ provider, sentAt: new Date() }).where(eq(emailOutbox.id, id));
  },

  async markFailed(db: Executor, id: number, provider: string, error: string) {
    await db
      .update(emailOutbox)
      .set({ provider, error: error.slice(0, 1000) })
      .where(eq(emailOutbox.id, id));
  },
};
