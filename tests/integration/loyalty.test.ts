import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  auditLog,
  courses,
  enrollments,
  ledgerEntries,
  lessons,
  notifications,
  settings,
  tracks,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { creditBalance } from "@/server/modules/commerce/service/ledger.service";
import {
  adjustPoints,
  award,
  getMyRewards,
  leaderboard,
  LoyaltyError,
  redeemPoints,
  tierFor,
} from "@/server/modules/loyalty/service/loyalty.service";
import { recordProgress } from "@/server/modules/engagement/service/engagement.service";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itl-";
const mk = (id: string, roles: Actor["roles"]) => ({ id: `${P}${id}`, roles, email: `${P}${id}@nata3lm.test` });
const admin = mk("admin", ["super_admin"]);
const student = mk("student", ["student"]);
const other = mk("other", ["student"]);
let savedLoyalty: unknown;

async function cleanup() {
  const ids = [admin, student, other].map((u) => u.id);
  await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(ledgerEntries).where(inArray(ledgerEntries.beneficiaryId, ids));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(notifications).where(inArray(notifications.userId, ids));
  await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  const [row] = await db.select().from(settings).where(eq(settings.key, "loyalty"));
  savedLoyalty = row?.value;
  await db.delete(settings).where(eq(settings.key, "loyalty")); // use defaults
  for (const u of [admin, student, other]) {
    await db.insert(users).values({ id: u.id, name: `${u.id} Name`, email: u.email, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
});

afterAll(async () => {
  await cleanup();
  if (savedLoyalty !== undefined) await db.insert(settings).values({ key: "loyalty", value: savedLoyalty });
  await db.$client.end();
});

describe("loyalty points", () => {
  it("tiers follow lifetime points", () => {
    expect(tierFor(0, [1000, 5000, 15000])).toMatchObject({ tier: "bronze", next: "silver", nextAt: 1000 });
    expect(tierFor(5000, [1000, 5000, 15000])).toMatchObject({ tier: "gold", next: "platinum" });
    expect(tierFor(20000, [1000, 5000, 15000])).toMatchObject({ tier: "platinum", next: null });
  });

  it("awards are idempotent per (reason, ref)", async () => {
    expect(await award(db, student.id, "quiz_passed", "a1")).toBe(25);
    expect(await award(db, student.id, "quiz_passed", "a1")).toBe(0);
    expect(await award(db, student.id, "purchase", "pay1", 300)).toBe(300);
    const r = await getMyRewards(db, student);
    expect(r).toMatchObject({ balance: 325, lifetime: 325, tier: "bronze" });
  });

  it("completing a lesson and daily activity earn points through recordProgress", async () => {
    const [q] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
    const c = await createCourse(db, admin, {
      slug: `${P}c`,
      kind: "track_course",
      trackId: q.id,
      titleAr: "كورس",
      titleEn: "Course",
    });
    const u = await addUnit(db, admin, c.id, { titleAr: "وحدة", titleEn: "Unit" });
    const l = await addLesson(db, admin, u.id, { slug: "l1", titleAr: "درس", titleEn: "Lesson" });
    await db.update(lessons).set({ isFreePreview: true }).where(eq(lessons.id, l.id));
    await submitForReview(db, admin, c.id).catch(() => undefined);
    await decideReview(db, admin, c.id, "approved");
    const before = (await getMyRewards(db, student)).balance;
    await recordProgress(db, student, l.id, { complete: true });
    await recordProgress(db, student, l.id, { complete: true }); // no double award
    const after = await getMyRewards(db, student);
    expect(after.balance - before).toBe(10 + 5); // lesson + daily streak
    expect(after.streak).toBe(1);
  });

  it("redeem converts whole SAR of points into checkout credit", async () => {
    await award(db, student.id, "purchase", "pay2", 1000);
    const bal = (await getMyRewards(db, student)).balance;
    await expect(redeemPoints(db, student, 100)).rejects.toBeInstanceOf(LoyaltyError); // below min 500
    await expect(redeemPoints(db, student, bal + 1000)).rejects.toMatchObject({ code: "not_enough_points" });
    const r = await redeemPoints(db, student, 1010); // 20 points = 1 SAR → 50 SAR, 1000 points
    expect(r).toMatchObject({ points: 1000, creditHalalas: 5000, balance: bal - 1000 });
    expect(await creditBalance(db, student.id)).toBe(5000);
  });

  it("admins adjust points (audited); students can't", async () => {
    await expect(adjustPoints(db, student, { userId: other.id, points: 50, note: "test" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(await adjustPoints(db, admin, { userId: other.id, points: 70, note: "مسابقة" })).toEqual({ balance: 70 });
    // Adjustments don't count toward tiers or the leaderboard.
    const top = await leaderboard(db, 100);
    expect(top.find((t) => t.userId === other.id)).toBeUndefined();
    expect(top.find((t) => t.userId === student.id)).toMatchObject({ firstName: `${P}student` });
  });
});
