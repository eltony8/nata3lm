import type { Db } from "@/server/db/client";
import { can, ForbiddenError, STAFF_ROLES, type Actor } from "@/server/common/permissions";
import { earningsBalance } from "@/server/modules/commerce/service/ledger.service";
import { deleteAccountInput } from "@/server/modules/users/dto/account.dto";
import { auditRepository } from "@/server/common/audit.repository";
import { usersRepository } from "@/server/modules/users/repository/users.repository";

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

/**
 * Students delete their own account by typing their email. A super admin can delete any account
 * (also staff), except one that is still owed money (record the payout first).
 */
export async function deleteAccount(db: Db, actor: Actor | null, raw: unknown) {
  if (!actor) throw new ForbiddenError("self");
  const data = deleteAccountInput.parse(raw);
  const self = actor.id === data.userId;
  const admin = can(actor, "users.manage_roles");
  if (!self && !admin) throw new ForbiddenError("users.manage_roles");

  const user = await usersRepository.findById(db, data.userId);
  if (!user || user.email === deletedEmail(user.id)) throw new ForbiddenError("self");
  if (user.email.toLowerCase() !== data.confirmEmail) throw new AccountDeletionError("confirm_mismatch");
  const roles = await usersRepository.roles(db, user.id);
  if (self && !admin && roles.some((r) => STAFF_ROLES.includes(r))) throw new AccountDeletionError("staff_account");
  if ((await earningsBalance(db, user.id)) > 0) throw new AccountDeletionError("balance_owed");

  await db.transaction(async (tx) => {
    await usersRepository.erasePersonalData(tx, user);
    await usersRepository.revokeOpenEnrollments(tx, user.id, "account_deleted");
    await usersRepository.update(tx, user.id, {
      name: DELETED_NAME,
      email: deletedEmail(user.id),
      emailVerified: false,
      image: null,
      status: "suspended",
    });
    // No personal data in the audit row: just who did it and which id.
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: "user.delete",
      entity: "users",
      entityId: user.id,
      after: { self, roles },
    });
  });
  return { deleted: true };
}
