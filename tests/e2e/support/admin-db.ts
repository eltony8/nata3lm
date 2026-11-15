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

/** The live theme settings (active theme + overrides), to put back after a test that changes them. */
export const snapshotTheme = () =>
  withSql((sql) => sql<{ key: string; value: unknown }[]>`select key, value from settings where key like 'theme.%'`);

/** Restores exactly what `snapshotTheme` saw (whatever theme the owner had active). */
export const restoreTheme = (rows: { key: string; value: unknown }[]) =>
  withSql(async (sql) => {
    await sql`delete from settings where key like 'theme.%'`;
    for (const r of rows)
      await sql`insert into settings (key, value, updated_by) values (${r.key}, ${sql.json(r.value as never)}, 'e2e-restore')`;
  });

/** One setting's stored value (undefined = never saved), to put back after a test changes it. */
export const snapshotSetting = (key: string) =>
  withSql(async (sql) => {
    const [row] = await sql<{ value: unknown }[]>`select value from settings where key = ${key}`;
    return row?.value;
  });

export const restoreSetting = (key: string, value: unknown) =>
  withSql(async (sql) => {
    await sql`delete from settings where key = ${key}`;
    if (value !== undefined)
      await sql`insert into settings (key, value, updated_by) values (${key}, ${sql.json(value as never)}, 'e2e-restore')`;
  });

/** Arabic title of a published course, by slug. */
export const courseTitleAr = (slug: string) =>
  withSql(async (sql) => {
    const [row] = await sql<{ title_ar: string }[]>`select title_ar from courses where slug = ${slug}`;
    return row.title_ar;
  });
