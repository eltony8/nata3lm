import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import { auditLog, branches, courses, tracks, universities, userRoles, users } from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import { upsertBranch, upsertUniversity } from "@/server/modules/catalog/service/catalog-admin.service";
import {
  getPublicCourse,
  getTrackCatalog,
  getUniversityCatalog,
  searchPublicCourses,
} from "@/server/modules/catalog/service/catalog-public.service";
import {
  addLesson,
  addUnit,
  arrangeLessons,
  CourseRuleError,
  createCourse,
  decideReview,
  deleteLesson,
  getCourseForEditor,
  listManagedCourses,
  listReviewQueue,
  reorderUnits,
  setCourseStaff,
  setCourseStatus,
  submitForReview,
  updateCourse,
} from "@/server/modules/catalog/service/courses.service";

const db = createDb(process.env.DATABASE_URL!);
const PREFIX = "itc-";
const admin: Actor = { id: `${PREFIX}admin`, roles: ["super_admin"] };
const assistantAdmin: Actor = { id: `${PREFIX}assistant`, roles: ["assistant_admin"] };
const teacher: Actor = { id: `${PREFIX}teacher`, roles: ["teacher"] };
const otherTeacher: Actor = { id: `${PREFIX}teacher2`, roles: ["teacher"] };
const student: Actor = { id: `${PREFIX}student`, roles: ["student"] };

let uniId = "";
let branchId = "";
let otherUniBranchId = "";
let quduratId = "";

async function cleanup() {
  await db.delete(courses).where(like(courses.slug, `${PREFIX}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${PREFIX}%`));
  const testUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(like(users.id, `${PREFIX}%`));
  if (testUsers.length)
    await db.delete(users).where(
      inArray(
        users.id,
        testUsers.map((u) => u.id),
      ),
    );
  const unis = await db
    .select({ id: universities.id })
    .from(universities)
    .where(like(universities.slug, `${PREFIX}%`));
  if (unis.length) {
    await db.delete(branches).where(
      inArray(
        branches.universityId,
        unis.map((u) => u.id),
      ),
    );
    await db.delete(universities).where(
      inArray(
        universities.id,
        unis.map((u) => u.id),
      ),
    );
  }
}

const draft = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug: `${PREFIX}${slug}`,
  kind: "university_subject",
  universityId: uniId,
  branchIds: [branchId],
  titleAr: "تراكيب البيانات",
  titleEn: "Data Structures",
  code: "CS 214",
  ...extra,
});

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, assistantAdmin, teacher, otherTeacher, student]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: `${u.id}@nata3lm.test`, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const uni = await upsertUniversity(db, admin, {
    slug: `${PREFIX}uni`,
    nameAr: "جامعة اختبار",
    nameEn: "Test University",
  });
  uniId = uni.id;
  branchId = (await upsertBranch(db, admin, { universityId: uniId, slug: "main", nameAr: "الرئيسي", nameEn: "Main" }))
    .id;
  const other = await upsertUniversity(db, admin, { slug: `${PREFIX}uni2`, nameAr: "جامعة تانية", nameEn: "Other" });
  otherUniBranchId = (
    await upsertBranch(db, admin, { universityId: other.id, slug: "xb", nameAr: "فرع س", nameEn: "X branch" })
  ).id;
  [{ id: quduratId }] = await db.select({ id: tracks.id }).from(tracks).where(eq(tracks.slug, "qudurat"));
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("catalog admin", () => {
  it("only catalog managers edit universities", async () => {
    await expect(
      upsertUniversity(db, teacher, { slug: `${PREFIX}nope`, nameAr: "لا", nameEn: "No" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(upsertUniversity(db, admin, { slug: "Bad Slug", nameAr: "اسم", nameEn: "Name" })).rejects.toThrow();
  });
});

describe("course drafts", () => {
  it("a teacher creates a draft and becomes its teacher; students can't create", async () => {
    const course = await createCourse(db, teacher, draft("ds"));
    expect(course.status).toBe("draft");
    const editor = await getCourseForEditor(db, teacher, course.id);
    expect(editor.staff.map((s) => [s.userId, s.role])).toEqual([[teacher.id, "teacher"]]);
    expect(editor.staff[0].revenueShareBps).toBeNull(); // money hidden from non-super-admins
    expect(editor.canEdit).toBe(true);
    await expect(createCourse(db, student, draft("nope"))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("validates kind references, branch ownership, slug uniqueness and group links", async () => {
    await expect(createCourse(db, teacher, draft("ds"))).rejects.toMatchObject({ code: "slug_taken" });
    await expect(createCourse(db, teacher, draft("b", { branchIds: [otherUniBranchId] }))).rejects.toMatchObject({
      code: "invalid_reference",
    });
    await expect(createCourse(db, teacher, draft("c", { universityId: null }))).rejects.toThrow();
    await expect(createCourse(db, teacher, draft("d", { trackId: quduratId }))).rejects.toThrow();
    await expect(createCourse(db, teacher, draft("e", { groupLink: "https://evil.example/join" }))).rejects.toThrow();
    const track = await createCourse(db, teacher, {
      slug: `${PREFIX}quant`,
      kind: "track_course",
      trackId: quduratId,
      titleAr: "الكمي",
      titleEn: "Quantitative",
      groupLink: "https://t.me/+abc123",
    });
    expect(track.trackId).toBe(quduratId);
  });

  it("other teachers can't see or edit someone else's course", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await expect(getCourseForEditor(db, otherTeacher, course.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addUnit(db, otherTeacher, course.id, { titleAr: "و", titleEn: "U" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(await listManagedCourses(db, otherTeacher)).toEqual([]);
  });
});

describe("structure and ordering", () => {
  it("adds units and lessons at the end, reorders, moves lessons between units", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    const u1 = await addUnit(db, teacher, course.id, { titleAr: "الوحدة 1", titleEn: "Unit 1" });
    const u2 = await addUnit(db, teacher, course.id, { titleAr: "الوحدة 2", titleEn: "Unit 2" });
    const a = await addLesson(db, teacher, u1.id, {
      slug: "01-arrays",
      titleAr: "المصفوفات",
      titleEn: "Arrays",
      isFreePreview: true,
    });
    const b = await addLesson(db, teacher, u1.id, { slug: "02-lists", titleAr: "القوائم", titleEn: "Lists" });
    await expect(
      addLesson(db, teacher, u2.id, { slug: "01-arrays", titleAr: "مكرر", titleEn: "Dup" }),
    ).rejects.toMatchObject({
      code: "slug_taken",
    });

    await reorderUnits(db, teacher, course.id, [u2.id, u1.id]);
    await expect(reorderUnits(db, teacher, course.id, [u2.id])).rejects.toMatchObject({ code: "invalid_order" });
    await arrangeLessons(db, teacher, course.id, [
      { unitId: u2.id, lessonIds: [b.id] },
      { unitId: u1.id, lessonIds: [a.id] },
    ]);
    const editor = await getCourseForEditor(db, teacher, course.id);
    expect(editor.units.map((u) => [u.titleEn, u.lessons.map((l) => l.slug)])).toEqual([
      ["Unit 2", ["02-lists"]],
      ["Unit 1", ["01-arrays"]],
    ]);
  });
});

describe("review and publishing", () => {
  it("empty courses can't be submitted", async () => {
    const empty = await createCourse(db, teacher, draft("empty"));
    await expect(submitForReview(db, teacher, empty.id)).rejects.toMatchObject({ code: "empty_course" });
  });

  it("submit freezes the draft for the teacher; changes requested returns it with a note", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await submitForReview(db, teacher, course.id, "جاهزة للمراجعة");
    await expect(addUnit(db, teacher, course.id, { titleAr: "ج", titleEn: "N" })).rejects.toMatchObject({
      code: "not_editable",
    });
    expect((await listReviewQueue(db, assistantAdmin)).map((r) => r.courseId)).toContain(course.id);
    await expect(listReviewQueue(db, teacher)).rejects.toBeInstanceOf(ForbiddenError);

    await expect(decideReview(db, assistantAdmin, course.id, "changes_requested")).rejects.toBeInstanceOf(
      CourseRuleError,
    );
    await decideReview(db, assistantAdmin, course.id, "changes_requested", "زوّد أمثلة في الوحدة الأولى");
    const editor = await getCourseForEditor(db, teacher, course.id);
    expect(editor.course.status).toBe("draft");
    expect(editor.reviews[0]).toMatchObject({
      decision: "changes_requested",
      decisionNote: "زوّد أمثلة في الوحدة الأولى",
    });
  });

  it("approval publishes; the public catalog shows it with its outline but no drafts", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await submitForReview(db, teacher, course.id);
    await decideReview(db, admin, course.id, "approved");

    const pub = await getPublicCourse(db, `${PREFIX}ds`);
    expect(pub?.course.titleEn).toBe("Data Structures");
    expect(pub?.teachers.map((t) => t.id)).toEqual([teacher.id]);
    expect(pub?.totals).toMatchObject({ lessons: 2, freePreviews: 1 });
    expect(JSON.stringify(pub)).not.toContain('"body"');

    const uni = await getUniversityCatalog(db, `${PREFIX}uni`);
    expect(uni?.courses.map((c) => c.slug)).toEqual([`${PREFIX}ds`]);
    expect(uni?.courses[0]).toMatchObject({ lessonCount: 2, hasFreePreview: true, branchIds: [branchId] });
    expect(await getPublicCourse(db, `${PREFIX}empty`)).toBeNull();
    expect((await getTrackCatalog(db, "qudurat"))?.courses.map((c) => c.slug)).not.toContain(`${PREFIX}quant`);
    expect((await searchPublicCourses(db, "CS 214")).map((c) => c.slug)).toContain(`${PREFIX}ds`);
    expect(await searchPublicCourses(db, "%")).toEqual([]);
  });

  it("teachers can't touch a published course; admins can; lessons can't be deleted while published", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await expect(updateCourse(db, teacher, course.id, draft("ds", { titleEn: "Changed" }))).rejects.toMatchObject({
      code: "not_editable",
    });
    await updateCourse(db, admin, course.id, draft("ds", { titleEn: "Data Structures (UQU)" }));
    const editor = await getCourseForEditor(db, admin, course.id);
    await expect(deleteLesson(db, admin, editor.units[0].lessons[0].id)).rejects.toMatchObject({
      code: "not_editable",
    });
  });

  it("archiving hides it from the catalog; restoring returns a draft", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await setCourseStatus(db, assistantAdmin, course.id, "archived");
    expect(await getPublicCourse(db, `${PREFIX}ds`)).toBeNull();
    await expect(setCourseStatus(db, assistantAdmin, course.id, "archived")).rejects.toMatchObject({
      code: "wrong_status",
    });
    await setCourseStatus(db, assistantAdmin, course.id, "draft");
    expect((await getCourseForEditor(db, teacher, course.id)).course.status).toBe("draft");
  });
});

describe("course staff and revenue share", () => {
  it("only super admins set teachers and revenue share; course teachers need the teacher role", async () => {
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, `${PREFIX}ds`));
    await expect(
      setCourseStaff(db, assistantAdmin, course.id, {
        userId: otherTeacher.id,
        role: "teacher",
        revenueShareBps: 4000,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      setCourseStaff(db, admin, course.id, { userId: student.id, role: "teacher", revenueShareBps: 1000 }),
    ).rejects.toMatchObject({ code: "not_a_teacher" });

    await setCourseStaff(db, admin, course.id, { userId: otherTeacher.id, role: "teacher", revenueShareBps: 4000 });
    await setCourseStaff(db, assistantAdmin, course.id, { userId: student.id, role: "assistant" });
    const editor = await getCourseForEditor(db, admin, course.id);
    expect(editor.staff.find((s) => s.userId === otherTeacher.id)?.revenueShareBps).toBe(4000);
    expect(editor.staff.find((s) => s.userId === student.id)).toMatchObject({ role: "assistant", revenueShareBps: 0 });

    // An assistant can view the course but not edit it.
    const asAssistant = await getCourseForEditor(db, student, course.id);
    expect(asAssistant.canEdit).toBe(false);
    await expect(addUnit(db, student, course.id, { titleAr: "و", titleEn: "U" })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});
