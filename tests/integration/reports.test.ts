import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  attempts,
  auditLog,
  courses,
  enrollments,
  ledgerEntries,
  lessonProgress,
  lessons,
  marketerCodes,
  orders,
  payments,
  products,
  studentProfiles,
  tracks,
  universities,
  userRoles,
  users,
} from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  setCourseStaff,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";
import { saveAssessment, saveQuestion } from "@/server/modules/assessments/service/assessments.service";
import {
  adminOverview,
  auditFacets,
  courseProgressReport,
  earningsReport,
  listAuditLog,
  marketerDashboard,
  revenueReport,
  studentsReport,
  teacherDashboard,
  videoReport,
} from "@/server/modules/reports/service/reports.service";
import { getThemeStudioState } from "@/server/modules/settings/service/themes.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "itr-";
const mk = (id: string, roles: Actor["roles"]): Actor => ({ id: `${P}${id}`, roles });
const owner = mk("owner", ["super_admin"]);
const assistant = mk("assistant", ["assistant_admin"]);
const teacher = mk("teacher", ["teacher"]);
const marketer = mk("marketer", ["marketer"]);
const student = mk("student", ["student"]);
const outsider = mk("outsider", ["student"]);
let courseId = "";
let productId = "";
let l1 = "";
let quizId = "";
let q1 = "";
let uniId = "";

async function cleanup() {
  const ids = (
    await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.id, `${P}%`))
  ).map((u) => u.id);
  if (ids.length) {
    const orderIds = (await db.select({ id: orders.id }).from(orders).where(inArray(orders.userId, ids))).map(
      (o) => o.id,
    );
    if (orderIds.length) await db.delete(payments).where(inArray(payments.orderId, orderIds));
    await db.delete(orders).where(inArray(orders.userId, ids));
    await db.delete(enrollments).where(inArray(enrollments.userId, ids));
    await db.delete(ledgerEntries).where(inArray(ledgerEntries.beneficiaryId, ids));
    await db.delete(marketerCodes).where(inArray(marketerCodes.userId, ids));
  }
  await db.delete(products).where(like(products.titleEn, `${P}%`));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(universities).where(like(universities.slug, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  for (const u of [owner, assistant, teacher, marketer, student, outsider]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: `${u.id}@nata3lm.test`, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  courseId = (
    await createCourse(db, teacher, {
      slug: `${P}course`,
      kind: "track_course",
      trackId: qudurat.id,
      titleAr: "كورس",
      titleEn: "Course",
    })
  ).id;
  const unit = await addUnit(db, teacher, courseId, { titleAr: "و", titleEn: "U" });
  l1 = (await addLesson(db, teacher, unit.id, { slug: "l1", titleAr: "د١", titleEn: "L1" })).id;
  const l2 = (await addLesson(db, teacher, unit.id, { slug: "l2", titleAr: "د٢", titleEn: "L2" })).id;
  await db
    .update(lessons)
    .set({ video: { provider: "youtube", videoId: "dQw4w9WgXcQ" } })
    .where(eq(lessons.id, l1));
  quizId = (
    await saveAssessment(db, teacher, { courseId, kind: "quiz", titleAr: "كويز", titleEn: "Quiz", published: true })
  ).id;
  q1 = (
    await saveQuestion(db, teacher, quizId, {
      type: "truefalse",
      promptEn: "Stacks are LIFO",
      promptAr: "الستاك LIFO",
      explanationAr: "آخر داخل أول خارج",
      data: {},
      answer: true,
    })
  ).id;
  await submitForReview(db, teacher, courseId);
  await decideReview(db, owner, courseId, "approved");
  await setCourseStaff(db, owner, courseId, { userId: teacher.id, role: "teacher", revenueShareBps: 5000 }).catch(
    () => undefined,
  );

  // A sale on 2020-03-15 through a marketer code (isolated from other data by its date).
  const [product] = await db
    .insert(products)
    .values({ type: "lifetime", titleAr: "منتج", titleEn: `${P}product`, priceHalalas: 10_000 })
    .returning();
  productId = product.id;
  const [code] = await db
    .insert(marketerCodes)
    .values({ userId: marketer.id, code: `${P}MK`.toUpperCase(), commissionBps: 1000 })
    .returning();
  const [order] = await db
    .insert(orders)
    .values({
      userId: student.id,
      productId,
      plan: "full",
      subtotal: 10_000,
      total: 10_000,
      marketerCodeId: code.id,
      status: "paid",
      createdAt: new Date("2020-03-15T09:00:00Z"),
    })
    .returning();
  await db.insert(payments).values({
    orderId: order.id,
    provider: "moyasar",
    amount: 10_000,
    feeHalalas: 250,
    status: "approved",
    reviewedAt: new Date("2020-03-15T10:00:00Z"),
  });
  await db.insert(ledgerEntries).values([
    { beneficiaryId: teacher.id, kind: "teacher_share", amount: 4500, orderId: order.id, createdBy: owner.id },
    { beneficiaryId: teacher.id, kind: "payout", amount: -1000, createdBy: owner.id },
    { beneficiaryId: marketer.id, kind: "marketer_commission", amount: 1000, orderId: order.id, createdBy: owner.id },
  ]);
  await db.insert(enrollments).values({ userId: student.id, courseId, source: "order", orderId: order.id });
  await db.insert(lessonProgress).values([
    { userId: student.id, lessonId: l1, videoSeconds: 300, videoBps: 9500, completedAt: new Date() },
    { userId: student.id, lessonId: l2, readBps: 3000 },
  ]);
  await db.insert(attempts).values({
    assessmentId: quizId,
    userId: student.id,
    questionOrder: [q1],
    responses: { [q1]: false },
    submittedAt: new Date(),
    score: 0,
    maxScore: 1,
  });
  const [uni] = await db
    .insert(universities)
    .values({ slug: `${P}uni`, nameAr: "جامعة", nameEn: "Uni" })
    .returning();
  uniId = uni.id;
  await db.insert(studentProfiles).values({ userId: student.id, stage: "university", universityId: uniId });
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("money reports (FR-100, FR-101, RULE-015)", () => {
  it("revenue is super-admin only and groups by Riyadh date", async () => {
    await expect(revenueReport(db, assistant)).rejects.toBeInstanceOf(ForbiddenError);
    const r = await revenueReport(db, owner, { from: "2020-03-01", to: "2020-04-01" });
    expect(r.totals).toMatchObject({ payments: 1, gross: 10_000, fees: 250, refunded: 0, net: 9750 });
    expect(r.series).toEqual([{ period: "2020-03-15", amount: 10_000, payments: 1 }]);
    expect(r.byProduct[0]).toMatchObject({ productId, amount: 10_000 });
    expect(r.byMethod).toEqual([{ provider: "moyasar", amount: 10_000, payments: 1 }]);
    expect(r.byMarketer[0]).toMatchObject({ marketerId: marketer.id, orders: 1, total: 10_000 });
    const monthly = await revenueReport(db, owner, { from: "2020-01-01", to: "2021-01-01", groupBy: "month" });
    expect(monthly.series).toEqual([{ period: "2020-03", amount: 10_000, payments: 1 }]);
  });

  it("earnings: earned, paid out, owed per person", async () => {
    await expect(earningsReport(db, assistant)).rejects.toBeInstanceOf(ForbiddenError);
    const rows = await earningsReport(db, owner);
    expect(rows.find((r) => r.userId === teacher.id)).toMatchObject({ earned: 4500, paidOut: 1000, owed: 3500 });
    expect(rows.find((r) => r.userId === marketer.id)).toMatchObject({ owed: 1000, roles: ["marketer"] });
  });
});

describe("learning reports (FR-102–FR-104)", () => {
  it("course progress: staff and report viewers only; completion and most-missed questions", async () => {
    await expect(courseProgressReport(db, outsider, courseId)).rejects.toBeInstanceOf(ForbiddenError);
    const r = await courseProgressReport(db, teacher, courseId);
    expect(r).toMatchObject({ students: 1, lessons: 2, avgCompletion: 50 });
    expect(r.perLesson.find((l) => l.id === l1)).toMatchObject({ started: 1, completed: 1 });
    expect(r.assessments[0]).toMatchObject({ id: quizId, attempts: 1, students: 1, avgBps: 0 });
    expect(r.mostMissed[0]).toMatchObject({ questionId: q1, seen: 1, wrong: 1, wrongBps: 10_000 });
    expect(await courseProgressReport(db, assistant, courseId)).toMatchObject({ students: 1 });
  });

  it("video: viewers, watch time and drop-off", async () => {
    const rows = await videoReport(db, teacher, courseId);
    expect(rows).toEqual([
      expect.objectContaining({
        lessonId: l1,
        viewers: 1,
        watchSeconds: 300,
        avgBps: 9500,
        dropOff: { q1: 0, q2: 0, q3: 0, q4: 0, done: 1 },
      }),
    ]);
    await expect(videoReport(db, teacher)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("students by university and course", async () => {
    await expect(studentsReport(db, student)).rejects.toBeInstanceOf(ForbiddenError);
    const r = await studentsReport(db, assistant);
    expect(r.byUniversity.find((u) => u.universityId === uniId)).toMatchObject({ students: 1 });
    expect(r.byCourse.find((c) => c.courseId === courseId)).toMatchObject({ students: 1 });
  });
});

describe("dashboards, audit, theme studio", () => {
  it("admin overview hides revenue from assistant admins", async () => {
    expect((await adminOverview(db, assistant)).revenueLast30Days).toBeNull();
    expect(typeof (await adminOverview(db, owner)).revenueLast30Days).toBe("number");
  });

  it("teacher and marketer dashboards show their own numbers", async () => {
    const t = await teacherDashboard(db, teacher);
    expect(t.courses.find((c) => c.id === courseId)).toMatchObject({ students: 1 });
    expect(t.earnings).toBe(3500);
    const m = await marketerDashboard(db, marketer);
    expect(m.codes[0]).toMatchObject({ orders: 1, sales: 10_000 });
    expect(m).toMatchObject({ commissionEarned: 1000, owed: 1000 });
  });

  it("audit log: super admin only, filters by actor and action prefix", async () => {
    await expect(listAuditLog(db, assistant)).rejects.toBeInstanceOf(ForbiddenError);
    const r = await listAuditLog(db, owner, { actorId: owner.id, action: "course." });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((i) => i.actorId === owner.id && i.action.startsWith("course."))).toBe(true);
    const page = await listAuditLog(db, owner, { actorId: teacher.id, limit: 2 });
    expect(page.items).toHaveLength(2);
    const next = await listAuditLog(db, owner, { actorId: teacher.id, limit: 2, before: page.nextBefore });
    expect(next.items[0].id).toBeLessThan(page.items[1].id);
    expect((await auditFacets(db, owner)).entities).toContain("courses");
  });

  it("theme studio state: super admin only, lists every installed theme", async () => {
    await expect(getThemeStudioState(db, assistant)).rejects.toBeInstanceOf(ForbiddenError);
    const s = await getThemeStudioState(db, owner);
    expect(s.themes.map((t) => t.id)).toEqual(expect.arrayContaining(["bosla", "market", "console"]));
    expect(s.themes.filter((t) => t.active)).toHaveLength(1);
  });
});
