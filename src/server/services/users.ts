import { and, count, desc, eq, gt, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, sessions, userRoles, users } from "@/server/db/schema";
import { assertCan, can, ForbiddenError, roles, type Actor, type Role } from "@/server/permissions";

export const DEFAULT_DEVICE_LIMIT = 2;

export async function getUserRoles(db: Db, userId: string): Promise<Role[]> {
  const rows = await db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.userId, userId));
  return rows.map((r) => r.role);
}

export async function countActiveSessions(db: Db, userId: string, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)));
  return row?.n ?? 0;
}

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
    await tx
      .insert(userRoles)
      .values(list.map((role) => ({ userId, role, grantedBy: "system" })))
      .onConflictDoNothing();
    await tx
      .insert(auditLog)
      .values({ actorId: "system", action: "user.create", entity: "users", entityId: userId, after: { roles: list } });
  });
}

const listInput = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
const PAGE_SIZE = 20;

export type UserRow = {
  id: string;
  name: string;
  email: string;
  status: "active" | "suspended";
  emailVerified: boolean;
  createdAt: Date;
  roles: Role[];
  activeSessions: number;
};

export async function listUsers(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "users.view");
  const { q, page } = listInput.parse(input ?? {});
  const where = q ? or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`)) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        status: users.status,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(users).where(where),
  ]);
  const ids = rows.map((r) => r.id);
  const [roleRows, sessionRows] = ids.length
    ? await Promise.all([
        db.select().from(userRoles).where(inArray(userRoles.userId, ids)),
        db
          .select({ userId: sessions.userId, n: count() })
          .from(sessions)
          .where(and(inArray(sessions.userId, ids), gt(sessions.expiresAt, sql`now()`)))
          .groupBy(sessions.userId),
      ])
    : [[], []];
  const items: UserRow[] = rows.map((r) => ({
    ...r,
    roles: roleRows.filter((x) => x.userId === r.id).map((x) => x.role),
    activeSessions: sessionRows.find((x) => x.userId === r.id)?.n ?? 0,
  }));
  return { items, total, page, pageSize: PAGE_SIZE };
}

async function audit(
  tx: Parameters<Parameters<Db["transaction"]>[0]>[0],
  actor: Actor,
  action: string,
  userId: string,
  before: unknown,
  after: unknown,
) {
  await tx.insert(auditLog).values({ actorId: actor.id, action, entity: "users", entityId: userId, before, after });
}

export type DeviceRow = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastSeenAt: Date;
};

/** Active sessions (= devices) of a user. The user themself, or staff with users.view. */
export async function listDevices(db: Db, actor: Actor | null, userId: string): Promise<DeviceRow[]> {
  if (!actor || (actor.id !== userId && !can(actor, "users.view"))) throw new ForbiddenError("self");
  return db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      ipAddress: sessions.ipAddress,
      createdAt: sessions.createdAt,
      lastSeenAt: sessions.updatedAt,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.updatedAt));
}

/** Signs one device out. The owner can do it for their own sessions; staff with users.manage_devices for anyone. */
export async function revokeDevice(db: Db, actor: Actor | null, sessionId: string): Promise<void> {
  if (!actor) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ userId: sessions.userId }).from(sessions).where(eq(sessions.id, sessionId));
    if (!row) return;
    if (row.userId !== actor.id && !can(actor, "users.manage_devices"))
      throw new ForbiddenError("users.manage_devices");
    await tx.delete(sessions).where(eq(sessions.id, sessionId));
    await audit(tx, actor, "user.revoke_device", row.userId, { sessionId }, null);
  });
}

/** Signs the user out everywhere, so they can sign in on new devices. */
export async function resetDevices(db: Db, actor: Actor | null, userId: string): Promise<number> {
  assertCan(actor, "users.manage_devices");
  return db.transaction(async (tx) => {
    const removed = await tx.delete(sessions).where(eq(sessions.userId, userId)).returning({ id: sessions.id });
    await audit(tx, actor, "user.reset_devices", userId, { sessions: removed.length }, { sessions: 0 });
    return removed.length;
  });
}

export async function setUserStatus(db: Db, actor: Actor | null, userId: string, status: "active" | "suspended") {
  assertCan(actor, "users.suspend");
  if (userId === actor.id) throw new ForbiddenError("self");
  const target = await getUserRoles(db, userId);
  // Only a super admin can suspend another admin.
  if (target.includes("super_admin") || target.includes("assistant_admin")) assertCan(actor, "users.manage_roles");
  await db.transaction(async (tx) => {
    const [before] = await tx.select({ status: users.status }).from(users).where(eq(users.id, userId));
    if (!before) throw new Error("User not found");
    await tx.update(users).set({ status }).where(eq(users.id, userId));
    if (status === "suspended") await tx.delete(sessions).where(eq(sessions.userId, userId));
    await audit(tx, actor, "user.set_status", userId, before, { status });
  });
}

const roleInput = z.enum(roles);

export async function setRole(db: Db, actor: Actor | null, userId: string, roleRaw: unknown, granted: boolean) {
  assertCan(actor, "users.manage_roles");
  const role = roleInput.parse(roleRaw);
  if (userId === actor.id && role === "super_admin" && !granted) throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    const before = (await tx.select().from(userRoles).where(eq(userRoles.userId, userId))).map((r) => r.role);
    if (granted) {
      await tx.insert(userRoles).values({ userId, role, grantedBy: actor.id }).onConflictDoNothing();
    } else {
      await tx.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.role, role)));
    }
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
