import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  accounts,
  attributions,
  auditLog,
  emailOutbox,
  enrollments,
  favorites,
  lessonProgress,
  notificationPrefs,
  notifications,
  pushSubscriptions,
  referralCodes,
  sessions,
  studentProfiles,
  userRoles,
  users,
  verifications,
} from "@/server/db/schema";
import { can, ForbiddenError, STAFF_ROLES, type Actor } from "@/server/permissions";
import { earningsBalance } from "./ledger.service";

/**
 * Account deletion (FR-011, RULE-019). Personal data is erased; orders, payments and ledger rows
 * stay (accounting) but point to an anonymous user row: no name, no email, no sign-in method.
 * Q&A posts stay for the other students, shown under "Deleted user".
 */

export class AccountDeletionError extends Error {
  constructor(public readonly code: "confirm_mismatch" | "staff_account" | "balance_owed") {
    super(code);
    this.name = "AccountDeletionError";
  }
}

export const DELETED_NAME = "Deleted user";
export const deletedEmail = (userId: string) => `deleted-${userId}@deleted.invalid`;

const input = z.object({
  userId: z.string().min(1).max(100),
  /** The account's current email, typed by the person deleting it. */
  confirmEmail: z.string().trim().toLowerCase().max(320),
});

/**
 * Students delete their own account by typing their email. A super admin can delete any account
 * (also staff), except one that is still owed money (record the payout first).
 */
export async function deleteAccount(db: Db, actor: Actor | null, raw: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = input.parse(raw);
  const self = actor.id === data.userId;
  const admin = can(actor, "users.manage_roles");
  if (!self && !admin) throw new ForbiddenError("users.manage_roles");

  const [user] = await db.select().from(users).where(eq(users.id, data.userId));
  if (!user || user.email === deletedEmail(user.id)) throw new ForbiddenError("self");
  if (user.email.toLowerCase() !== data.confirmEmail) throw new AccountDeletionError("confirm_mismatch");
  const roles = (await db.select().from(userRoles).where(eq(userRoles.userId, user.id))).map((r) => r.role);
  if (self && !admin && roles.some((r) => STAFF_ROLES.includes(r))) throw new AccountDeletionError("staff_account");
  if ((await earningsBalance(db, user.id)) > 0) throw new AccountDeletionError("balance_owed");

  await db.transaction(async (tx) => {
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.delete(accounts).where(eq(accounts.userId, user.id));
    await tx.delete(verifications).where(inArray(verifications.identifier, [user.email, user.email.toLowerCase()]));
    await tx.delete(studentProfiles).where(eq(studentProfiles.userId, user.id));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, user.id));
    await tx.delete(notificationPrefs).where(eq(notificationPrefs.userId, user.id));
    await tx.delete(notifications).where(eq(notifications.userId, user.id));
    await tx.delete(favorites).where(eq(favorites.userId, user.id));
    await tx.delete(lessonProgress).where(eq(lessonProgress.userId, user.id));
    await tx.delete(attributions).where(eq(attributions.userId, user.id));
    await tx.delete(referralCodes).where(eq(referralCodes.userId, user.id));
    await tx.delete(emailOutbox).where(eq(emailOutbox.to, user.email));
    await tx.delete(userRoles).where(eq(userRoles.userId, user.id));
    await tx
      .update(enrollments)
      .set({ status: "revoked", lockReason: "account_deleted" })
      .where(and(eq(enrollments.userId, user.id), inArray(enrollments.status, ["active", "locked"])));
    await tx
      .update(users)
      .set({
        name: DELETED_NAME,
        email: deletedEmail(user.id),
        emailVerified: false,
        image: null,
        status: "suspended",
      })
      .where(eq(users.id, user.id));
    // No personal data in the audit row: just who did it and which id.
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: "user.delete",
      entity: "users",
      entityId: user.id,
      after: { self, roles },
    });
  });
  return { deleted: true };
}
