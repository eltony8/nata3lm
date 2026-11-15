import type { Db } from "@/server/db/client";
import { assertCan, can, ForbiddenError, type Actor, type Role } from "@/server/common/permissions";
import { listUsersInput, roleInput, type DeviceDto, type UserPageDto } from "@/server/modules/users/dto/users.dto";
import { usersMapper } from "@/server/modules/users/mapper/users.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { usersRepository as repo } from "@/server/modules/users/repository/users.repository";
import type { Executor } from "@/server/common/executor";

/** Users: roles, admin list, devices (sessions), suspension. */

export type { UserListItemDto as UserRow, DeviceDto as DeviceRow } from "@/server/modules/users/dto/users.dto";

export const DEFAULT_DEVICE_LIMIT = 2;
const PAGE_SIZE = 20;

export const getUserRoles = (db: Db, userId: string): Promise<Role[]> => repo.roles(db, userId);

/** Account status (active / suspended), or null for an unknown user. */
export const getUserStatus = (db: Db, userId: string) => repo.findStatus(db, userId);

export const countActiveSessions = (db: Db, userId: string, now = new Date()): Promise<number> =>
  repo.countActiveSessions(db, userId, now);

/** Initial roles for a new account: student, plus super_admin for emails listed in SUPER_ADMIN_EMAILS. */
export function initialRoles(email: string, superAdminEmails = process.env.SUPER_ADMIN_EMAILS ?? ""): Role[] {
  const admins = superAdminEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase()) ? ["student", "super_admin"] : ["student"];
}

export async function assignInitialRoles(db: Db, userId: string, email: string) {
  const list = initialRoles(email);
  await db.transaction(async (tx) => {
    await repo.insertRoles(tx, userId, list, "system");
    await auditRepository.insert(tx, {
      actorId: "system",
      action: "user.create",
      entity: "users",
      entityId: userId,
      after: { roles: list },
    });
  });
}

export async function listUsers(db: Db, actor: Actor | null, input: unknown): Promise<UserPageDto> {
  assertCan(actor, "users.view");
  const { q, page } = listUsersInput.parse(input ?? {});
  const [rows, total] = await repo.page(db, q, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  const ids = rows.map((r) => r.id);
  const [roleRows, sessionRows] = await Promise.all([repo.rolesOf(db, ids), repo.activeSessionCounts(db, ids)]);
  return { items: usersMapper.toListItems(rows, roleRows, sessionRows), total, page, pageSize: PAGE_SIZE };
}

const audit = (tx: Executor, actor: Actor, action: string, userId: string, before: unknown, after: unknown) =>
  auditRepository.insert(tx, { actorId: actor.id, action, entity: "users", entityId: userId, before, after });

/** Active sessions (= devices) of a user. The user themself, or staff with users.view. */
export async function listDevices(db: Db, actor: Actor | null, userId: string): Promise<DeviceDto[]> {
  if (!actor || (actor.id !== userId && !can(actor, "users.view"))) throw new ForbiddenError("self");
  return repo.activeSessions(db, userId, new Date());
}

/** Signs one device out. The owner can do it for their own sessions; staff with users.manage_devices for anyone. */
export async function revokeDevice(db: Db, actor: Actor | null, sessionId: string): Promise<void> {
  if (!actor) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const owner = await repo.sessionOwner(tx, sessionId);
    if (!owner) return;
    if (owner !== actor.id && !can(actor, "users.manage_devices")) throw new ForbiddenError("users.manage_devices");
    await repo.deleteSession(tx, sessionId);
    await audit(tx, actor, "user.revoke_device", owner, { sessionId }, null);
  });
}

/** Signs the user out everywhere, so they can sign in on new devices. */
export async function resetDevices(db: Db, actor: Actor | null, userId: string): Promise<number> {
  assertCan(actor, "users.manage_devices");
  return db.transaction(async (tx) => {
    const removed = await repo.deleteSessionsOf(tx, userId);
    await audit(tx, actor, "user.reset_devices", userId, { sessions: removed }, { sessions: 0 });
    return removed;
  });
}

export async function setUserStatus(db: Db, actor: Actor | null, userId: string, status: "active" | "suspended") {
  assertCan(actor, "users.suspend");
  if (userId === actor.id) throw new ForbiddenError("self");
  const target = await getUserRoles(db, userId);
  // Only a super admin can suspend another admin.
  if (target.includes("super_admin") || target.includes("assistant_admin")) assertCan(actor, "users.manage_roles");
  await db.transaction(async (tx) => {
    const before = await repo.findStatus(tx, userId);
    if (!before) throw new Error("User not found");
    await repo.update(tx, userId, { status });
    if (status === "suspended") await repo.deleteSessionsOf(tx, userId);
    await audit(tx, actor, "user.set_status", userId, before, { status });
  });
}

export async function setRole(db: Db, actor: Actor | null, userId: string, roleRaw: unknown, granted: boolean) {
  assertCan(actor, "users.manage_roles");
  const role = roleInput.parse(roleRaw);
  if (userId === actor.id && role === "super_admin" && !granted) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const before = await repo.roles(tx, userId);
    if (granted) await repo.insertRoles(tx, userId, [role], actor.id);
    else await repo.deleteRole(tx, userId, role);
    const after = granted ? [...new Set([...before, role])] : before.filter((r) => r !== role);
    await audit(
      tx,
      actor,
      granted ? "user.grant_role" : "user.revoke_role",
      userId,
      { roles: before },
      { roles: after },
    );
  });
}
