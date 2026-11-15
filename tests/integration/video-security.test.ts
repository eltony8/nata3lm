import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import { auditLog, courses, enrollments, lessons, settings, tracks, userRoles, users } from "@/server/db/schema";
import type { Actor } from "@/server/common/permissions";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import { getLessonForPlayer } from "@/server/modules/lessons/service/lessons.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itv-";
const mk = (id: string, roles: Actor["roles"]) => ({ id: `${P}${id}-abcdef`, roles, email: `${P}${id}@nata3lm.test` });
const admin = mk("admin", ["super_admin"]);
const student = mk("student", ["student"]);
let saved: unknown;

async function cleanup() {
  const ids = [admin, student].map((u) => u.id);
  await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  const [row] = await db.select().from(settings).where(eq(settings.key, "video_security"));
  saved = row?.value;
  for (const u of [admin, student]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: u.email, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [q] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  const c = await createCourse(db, admin, {
    slug: `${P}c`,
    kind: "track_course",
    trackId: q.id,
    titleAr: "كورس",
    titleEn: "Course",
  });
  const u = await addUnit(db, admin, c.id, { titleAr: "وحدة", titleEn: "Unit" });
  const l = await addLesson(db, admin, u.id, { slug: "paid", titleAr: "مدفوع", titleEn: "Paid" });
  await db
    .update(lessons)
    .set({ video: { provider: "youtube", videoId: "dQw4w9WgXcQ" } })
    .where(eq(lessons.id, l.id));
  await submitForReview(db, admin, c.id).catch(() => undefined);
  await decideReview(db, admin, c.id, "approved");
  await db.insert(enrollments).values({ userId: student.id, courseId: c.id, source: "manual" });
});

afterAll(async () => {
  await cleanup();
  await db.delete(settings).where(eq(settings.key, "video_security"));
  if (saved !== undefined) await db.insert(settings).values({ key: "video_security", value: saved });
  await db.$client.end();
});

const play = async (viewer: typeof admin) => {
  const r = await getLessonForPlayer(db, viewer, `${P}c`, "paid");
  if (r.status !== "ok") throw new Error(r.status);
  return r.data;
};

describe("video protection", () => {
  it("watermarks the viewer's email and short id", async () => {
    await db.delete(settings).where(eq(settings.key, "video_security")); // defaults: watermark on
    const d = await play(student);
    expect(d.watermark).toBe(`${student.email} · ${student.id.slice(0, 6)}`);
    expect(d.playback).toMatchObject({ kind: "embed", provider: "youtube" });
  });

  it("with paidRequiresProtected, students don't get a copyable YouTube link; staff still do", async () => {
    await db
      .insert(settings)
      .values({ key: "video_security", value: { watermark: false, watermarkOpacity: 20, paidRequiresProtected: true } })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: { watermark: false, watermarkOpacity: 20, paidRequiresProtected: true } },
      });
    const d = await play(student);
    expect(d.playback).toEqual({ kind: "unavailable" });
    expect(d.watermark).toBeNull();
    expect(JSON.stringify(d)).not.toContain("dQw4w9WgXcQ");
    expect((await play(admin)).playback).toMatchObject({ kind: "embed", provider: "youtube" });
  });
});
