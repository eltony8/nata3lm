import postgres from "postgres";

/** DB helpers for tests/e2e/lesson-editor.spec.ts (T-008 review). */
const databaseUrl = process.env.DATABASE_URL || "postgres://nata3lm:nata3lm@localhost:5433/nata3lm";

/** A course with one unit and one lesson, taught by `email`. Returns ids and slugs. */
export async function makeTeacherCourse(email: string, status: "draft" | "published") {
  const sql = postgres(databaseUrl, { max: 1 });
  try {
    const [user] = await sql<{ id: string }[]>`select id from users where email = ${email.toLowerCase()}`;
    await sql`insert into user_roles (user_id, role, granted_by) values (${user.id}, 'teacher', 'e2e') on conflict do nothing`;
    const slug = `e2e-editor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const [course] = await sql<{ id: string }[]>`
      insert into courses (slug, kind, title_ar, title_en, status, created_by, published_at)
      values (${slug}, 'general', 'كورس المحرر', 'Editor course', ${status}, ${user.id}, ${status === "published" ? sql`now()` : null})
      returning id`;
    await sql`insert into course_staff (course_id, user_id, role) values (${course.id}, ${user.id}, 'teacher')`;
    const [unit] = await sql<{ id: string }[]>`
      insert into units (course_id, position, title_ar, title_en) values (${course.id}, 0, 'الوحدة', 'Unit') returning id`;
    const [lesson] = await sql<{ id: string }[]>`
      insert into lessons (unit_id, position, slug, title_ar, title_en, is_free_preview)
      values (${unit.id}, 0, 'l1', 'درس المحرر', 'Editor lesson', true) returning id`;
    return { courseId: course.id, courseSlug: slug, lessonId: lesson.id };
  } finally {
    await sql.end();
  }
}
