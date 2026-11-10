/**
 * Grant or revoke a role from the command line (bootstrap the first admins).
 *   pnpm user:grant someone@example.com super_admin
 *   pnpm user:grant someone@example.com teacher --revoke
 * Every change is written to audit_log with actor "cli".
 */
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { auditLog, roleValues, userRoles, users } from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment provides DATABASE_URL.
}

const [email, role, flag] = process.argv.slice(2);
if (!email || !role || !(roleValues as readonly string[]).includes(role)) {
  console.error(`Usage: pnpm user:grant <email> <${roleValues.join("|")}> [--revoke]`);
  process.exit(1);
}
const revoke = flag === "--revoke";
const typedRole = role as (typeof roleValues)[number];

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(sql);
const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase()));
if (!user) {
  console.error(`No user with email ${email}. They must sign up first.`);
  await sql.end();
  process.exit(1);
}
await db.transaction(async (tx) => {
  if (revoke) {
    await tx.delete(userRoles).where(and(eq(userRoles.userId, user.id), eq(userRoles.role, typedRole)));
  } else {
    await tx.insert(userRoles).values({ userId: user.id, role: typedRole, grantedBy: "cli" }).onConflictDoNothing();
  }
  await tx.insert(auditLog).values({
    actorId: "cli",
    action: revoke ? "user.revoke_role" : "user.grant_role",
    entity: "users",
    entityId: user.id,
    after: { role: typedRole },
  });
});
console.log(`${revoke ? "Revoked" : "Granted"} ${typedRole} ${revoke ? "from" : "to"} ${email}.`);
await sql.end();
