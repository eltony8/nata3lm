import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import { auditLog, courses, settings, tracks, userRoles, users } from "@/server/db/schema";
import type { Actor } from "@/server/common/permissions";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import { listHomeCourses } from "@/server/modules/catalog/service/catalog-public.service";
import { lastMonths, platformCharts, teacherCharts } from "@/server/modules/reports/service/reports.service";
import { getSetting, setSetting } from "@/server/modules/settings/service/settings.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "ith-";
const admin = { id: `${P}admin-abcdef`, roles: ["super_admin"] as Actor["roles"], email: `${P}admin@nata3lm.test` };
const ids: string[] = [];
let saved: unknown;

async function cleanup() {
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(users).where(inArray(users.id, [admin.id]));
}

async function publishedCourse(slug: string) {
  const [q] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  const c = await createCourse(db, admin, {
    slug: `${P}${slug}`,
    kind: "track_course",
    trackId: q.id,
    titleAr: `مادة ${slug}`,
    titleEn: `Subject ${slug}`,
  });
  const u = await addUnit(db, admin, c.id, { titleAr: "وحدة", titleEn: "Unit" });
  await addLesson(db, admin, u.id, { slug: "l1", titleAr: "درس", titleEn: "Lesson" });
  await submitForReview(db, admin, c.id).catch(() => undefined);
  await decideReview(db, admin, c.id, "approved");
  return c.id;
}

beforeAll(async () => {
  await cleanup();
  const [row] = await db.select().from(settings).where(eq(settings.key, "home"));
  saved = row?.value;
  await db.insert(users).values({ id: admin.id, name: admin.id, email: admin.email, emailVerified: true });
  await db.insert(userRoles).values({ userId: admin.id, role: "super_admin" });
  for (const s of ["a", "b", "c"]) ids.push(await publishedCourse(s));
});

afterAll(async () => {
  await cleanup();
  await db.delete(settings).where(eq(settings.key, "home"));
  if (saved !== undefined) await db.insert(settings).values({ key: "home", value: saved });
  await db.$client.end();
});

describe("home page settings", () => {
  it("manual mode shows exactly the picked subjects in the admin's order", async () => {
    const [a, b, c] = ids;
    await setSetting(db, admin, "home", {
      mode: "manual",
      featuredIds: [c, a],
      limit: 6,
    });
    const home = await getSetting(db, "home");
    const list = await listHomeCourses(db, home);
    expect(list.map((x) => x.id)).toEqual([c, a]);
    expect(list.some((x) => x.id === b)).toBe(false);
  });

  it("skips picks that are no longer published", async () => {
    const [a, b] = ids;
    await db.update(courses).set({ status: "draft" }).where(eq(courses.id, b));
    const list = await listHomeCourses(db, { mode: "manual", featuredIds: [b, a], limit: 6 });
    expect(list.map((x) => x.id)).toEqual([a]);
    await db.update(courses).set({ status: "published" }).where(eq(courses.id, b));
  });

  it("auto mode (or an empty pick list) uses the most-joined subjects up to the limit", async () => {
    const auto = await listHomeCourses(db, { mode: "auto", featuredIds: [ids[0]], limit: 3 });
    expect(auto.length).toBeLessThanOrEqual(3);
    const empty = await listHomeCourses(db, { mode: "manual", featuredIds: [], limit: 3 });
    expect(empty.length).toBeGreaterThan(0);
  });

  it("rejects invalid settings", async () => {
    await expect(
      setSetting(db, admin, "home", {
        mode: "manual",
        featuredIds: ["not-a-uuid"],
        limit: 6,
      }),
    ).rejects.toThrow();
  });

  it("teacher charts only count the teacher's own subjects", async () => {
    const charts = await teacherCharts(db, admin, new Date("2026-11-15T12:00:00Z"));
    // The admin created the test subjects (course staff) but nobody is enrolled in them.
    expect(charts.byMonth.reduce((s, m) => s + m.n, 0)).toBe(0);
    expect(charts.byUniversity).toEqual([]);
  });

  it("platform charts are for admins only", async () => {
    await expect(platformCharts(db, { id: "x", roles: ["student"] }, new Date())).rejects.toThrow();
  });

  it("charts always return the last 6 months, oldest first", async () => {
    const charts = await platformCharts(db, admin, new Date("2026-11-15T12:00:00Z"));
    expect(charts.byMonth.map((m) => m.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(charts.byUniversity.length).toBeLessThanOrEqual(6);
  });
});

describe("lastMonths", () => {
  it("crosses year boundaries", () => {
    expect(lastMonths(new Date("2027-02-03T00:00:00Z"), 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
