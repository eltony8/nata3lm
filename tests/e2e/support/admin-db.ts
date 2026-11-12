import postgres from "postgres";

/** DB helpers for tests/e2e/admin-reports.spec.ts (T-014). */
const databaseUrl = process.env.DATABASE_URL || "postgres://nata3lm:nata3lm@localhost:5433/nata3lm";

async function withSql<T>(fn: (sql: postgres.Sql) => Promise<T>) {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    return await fn(sql);
  } finally {
    await sql.end();
  }
}

export const grantRole = (email: string, role: "super_admin" | "assistant_admin" | "teacher" | "marketer") =>
  withSql(async (sql) => {
    const [user] = await sql<{ id: string }[]>`select id from users where email = ${email.toLowerCase()}`;
    await sql`insert into user_roles (user_id, role, granted_by) values (${user.id}, ${role}, 'e2e') on conflict do nothing`;
    return user.id;
  });

export const addMarketerCode = (userId: string, code: string) =>
  withSql(
    (sql) =>
      sql`insert into marketer_codes (user_id, code, commission_bps, student_discount_bps) values (${userId}, ${code}, 1000, 500) on conflict do nothing`,
  );

/** Puts the live theme back to Console with no overrides (the Theme Studio test changes it). */
export const restoreConsoleTheme = () =>
  withSql(async (sql) => {
    await sql`insert into settings (key, value, updated_by) values ('theme.active', '"console"'::jsonb, 'e2e')
              on conflict (key) do update set value = excluded.value`;
    await sql`delete from settings where key = 'theme.overrides.console'`;
  });
