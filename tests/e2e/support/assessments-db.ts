import postgres from "postgres";

/** DB helpers for tests/e2e/assessments.spec.ts (T-010). */
const databaseUrl = process.env.DATABASE_URL || "postgres://nata3lm:nata3lm@localhost:5433/nata3lm";

async function withSql<T>(fn: (sql: postgres.Sql) => Promise<T>) {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    return await fn(sql);
  } finally {
    await sql.end();
  }
}

export const assessmentIdByTitle = (titleEn: string) =>
  withSql(async (sql) => {
    const [row] = await sql<{ id: string }[]>`select id from assessments where title_en = ${titleEn} limit 1`;
    if (!row) throw new Error(`Assessment "${titleEn}" not found: run pnpm db:seed:demo-assessments`);
    return row.id;
  });

export const courseIdBySlug = (slug: string) =>
  withSql(async (sql) => {
    const [row] = await sql<{ id: string }[]>`select id from courses where slug = ${slug}`;
    return row.id;
  });

/** Moves an attempt's deadline into the past (the server then refuses saves). */
export const expireAttempt = (attemptId: string) =>
  withSql((sql) => sql`update attempts set deadline_at = now() - interval '1 second' where id = ${attemptId}`);

/** Makes a user a teacher of a course (platform role + course staff). */
export const makeCourseTeacher = (email: string, courseSlug: string) =>
  withSql(async (sql) => {
    const [user] = await sql<{ id: string }[]>`select id from users where email = ${email.toLowerCase()}`;
    const [course] = await sql<{ id: string }[]>`select id from courses where slug = ${courseSlug}`;
    await sql`insert into user_roles (user_id, role, granted_by) values (${user.id}, 'teacher', 'e2e') on conflict do nothing`;
    await sql`insert into course_staff (course_id, user_id, role) values (${course.id}, ${user.id}, 'teacher') on conflict do nothing`;
  });
