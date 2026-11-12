import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL || "postgres://nata3lm:nata3lm@localhost:5433/nata3lm";

export async function getLatestEmailLink(to: string, timeoutMs = 5000): Promise<string> {
  const sql = postgres(databaseUrl, { max: 1 });
  const start = Date.now();
  try {
    while (Date.now() - start < timeoutMs) {
      const rows = await sql<{ text: string; html: string }[]>`
        SELECT text, html FROM email_outbox
        WHERE "to" = ${to.toLowerCase()}
        ORDER BY id DESC
        LIMIT 1
      `;
      if (rows.length > 0) {
        const match = rows[0].text.match(/https?:\/\/[^\s]+/);
        if (match) {
          return match[0];
        }
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error(`Timeout waiting for email in outbox for ${to}`);
  } finally {
    await sql.end();
  }
}

export function toRelativeUrl(fullUrl: string): string {
  try {
    const u = new URL(fullUrl);
    return u.pathname + u.search + u.hash;
  } catch {
    return fullUrl;
  }
}

export async function grantSuperAdmin(email: string): Promise<void> {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const [user] = await sql<{ id: string }[]>`
      SELECT id FROM users WHERE email = ${email.toLowerCase()}
    `;
    if (user) {
      await sql`
        INSERT INTO user_roles (user_id, role, granted_by)
        VALUES (${user.id}, 'super_admin', 'e2e')
        ON CONFLICT DO NOTHING
      `;
    }
  } finally {
    await sql.end();
  }
}

export async function enrollUserInCourse(email: string, courseSlug: string): Promise<void> {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const [user] = await sql<{ id: string }[]>`
      SELECT id FROM users WHERE email = ${email.toLowerCase()}
    `;
    const [course] = await sql<{ id: string }[]>`
      SELECT id FROM courses WHERE slug = ${courseSlug}
    `;
    if (user && course) {
      await sql`
        INSERT INTO enrollments (id, user_id, course_id, status, source)
        VALUES (gen_random_uuid(), ${user.id}, ${course.id}, 'active', 'manual')
        ON CONFLICT DO NOTHING
      `;
    }
  } finally {
    await sql.end();
  }
}
