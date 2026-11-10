import type { Db } from "@/server/db/client";
import { emailOutbox } from "@/server/db/schema";
import { eq } from "drizzle-orm";

export type OutgoingEmail = { to: string; kind: string; subject: string; text: string; html: string };

/**
 * Records the email in `email_outbox`, then delivers it through Resend when RESEND_API_KEY is set.
 * Without a key (development, tests) the outbox row is the mailbox: nothing leaves the machine.
 * Delivery errors are recorded, never thrown: a failed email must not break sign-up.
 */
export async function sendEmail(db: Db, email: OutgoingEmail): Promise<void> {
  const [row] = await db.insert(emailOutbox).values(email).returning({ id: emailOutbox.id });
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") console.info(`[email:dev] ${email.kind} → ${email.to}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Nata3lm <no-reply@nata3lm.com>",
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    await db.update(emailOutbox).set({ provider: "resend", sentAt: new Date() }).where(eq(emailOutbox.id, row.id));
  } catch (error) {
    console.error("[email] delivery failed", error);
    await db
      .update(emailOutbox)
      .set({ provider: "resend", error: String(error).slice(0, 1000) })
      .where(eq(emailOutbox.id, row.id));
  }
}
