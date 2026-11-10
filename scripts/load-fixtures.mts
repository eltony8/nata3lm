/**
 * Creates verified load-test users (load-0..N@nata3lm.test, role teacher so the student
 * device limit doesn't interfere) with a known password. Idempotent. Never run in production.
 *   pnpm load:fixtures [count]
 */
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { accounts, userRoles, users } from "../src/server/db/schema.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment provides DATABASE_URL.
}
if (process.env.NODE_ENV === "production") throw new Error("Refusing to create load-test users in production.");

export const LOAD_PASSWORD = "load-test-pass-1";
const count = Number(process.argv[2] ?? 20);
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(sql);
const hash = await hashPassword(LOAD_PASSWORD);

for (let i = 0; i < count; i++) {
  const email = `load-${i}@nata3lm.test`;
  const [existing] = await sql`select id from users where email = ${email}`;
  if (existing) continue;
  const id = randomUUID();
  await db.insert(users).values({ id, name: `Load ${i}`, email, emailVerified: true });
  await db
    .insert(accounts)
    .values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
  await db.insert(userRoles).values([
    { userId: id, role: "student", grantedBy: "load-fixtures" },
    { userId: id, role: "teacher", grantedBy: "load-fixtures" },
  ]);
}
console.log(`Load-test users ready: load-0..${count - 1}@nata3lm.test`);
await sql.end();
