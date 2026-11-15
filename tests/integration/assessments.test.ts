import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import { auditLog, courses, enrollments, files, tracks, userRoles, users } from "@/server/db/schema";
import { ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  AssessmentError,
  autoSubmitExpired,
  getAttemptResult,
  gradeSubmission,
  listCourseAssessments,
  listSubmissionsToGrade,
  saveAssessment,
  saveQuestion,
  saveResponses,
  startAttempt,
  submitAssignment,
  submitAttempt,
} from "@/server/modules/assessments/service/assessments.service";
import {
  addLesson,
  addUnit,
  createCourse,
  decideReview,
  setCourseStaff,
  submitForReview,
} from "@/server/modules/catalog/service/courses.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "ita-";
const mk = (id: string, roles: Actor["roles"]): Actor => ({ id: `${P}${id}`, roles });
const admin = mk("admin", ["super_admin"]);
const teacher = mk("teacher", ["teacher"]);
const helper = mk("helper", ["student"]);
const student = mk("student", ["student"]);
const outsider = mk("outsider", ["student"]);
let courseId = "";

async function cleanup() {
  const ids = (
    await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.id, `${P}%`))
  ).map((u) => u.id);
  if (ids.length) await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(files).where(like(files.ownerId, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
}

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, teacher, helper, student, outsider]) {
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
  await addLesson(db, teacher, unit.id, { slug: "l1", titleAr: "د", titleEn: "L" });
  await submitForReview(db, teacher, courseId);
  await decideReview(db, admin, courseId, "approved");
  await setCourseStaff(db, admin, courseId, { userId: helper.id, role: "assistant" });
  await db.insert(enrollments).values({ userId: student.id, courseId, source: "manual" });
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("timed exam (RULE-023, US-006)", () => {
  let examId = "";
  let q1 = "";
  let q2 = "";

  it("authors build an exam; assistants and students can't", async () => {
    await expect(
      saveAssessment(db, teacher, { courseId, kind: "exam", titleAr: "امتحان", titleEn: "Exam" }),
    ).rejects.toThrow(); // no time limit
    const exam = await saveAssessment(db, teacher, {
      courseId,
      kind: "exam",
      titleAr: "امتحان",
      titleEn: "Exam",
      timeLimitSec: 600,
      maxAttempts: 1,
      published: true,
    });
    examId = exam.id;
    q1 = (
      await saveQuestion(db, teacher, examId, {
        type: "single",
        promptEn: "2+2?",
        promptAr: "٢+٢؟",
        explanationAr: "أربعة",
        data: { options: ["3", "4"] },
        answer: 1,
      })
    ).id;
    q2 = (
      await saveQuestion(db, teacher, examId, {
        type: "fill",
        promptEn: "TCP is ___",
        promptAr: "TCP",
        explanationAr: "موثوق",
        data: { template: "TCP is ___" },
        answer: ["reliable"],
        points: 2,
      })
    ).id;
    await expect(
      saveQuestion(db, helper, examId, {
        type: "truefalse",
        promptEn: "x",
        promptAr: "x",
        explanationAr: "x",
        data: {},
        answer: true,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("students without access can't start; the payload has no answers (AC-015)", async () => {
    await expect(startAttempt(db, outsider, examId)).rejects.toMatchObject({ code: "no_access" });
    const t0 = new Date();
    const start = await startAttempt(db, student, examId, t0);
    expect(start.deadlineAt!.getTime()).toBe(t0.getTime() + 600_000);
    expect(JSON.stringify(start.questions)).not.toMatch(/reliable|"answer"|أربعة/);
    expect(start.questions.map((q) => q.id).sort()).toEqual([q1, q2].sort());
    const again = await startAttempt(db, student, examId, new Date(t0.getTime() + 1000));
    expect(again).toMatchObject({ attemptId: start.attemptId, resumed: true });
  });

  it("answers after the server deadline are rejected; auto-submit grades what was saved (AC-016)", async () => {
    const list = await listCourseAssessments(db, student, courseId);
    const attemptStart = await startAttempt(db, student, examId);
    await saveResponses(db, student, attemptStart.attemptId, { [q1]: 1 });
    const afterDeadline = new Date(attemptStart.deadlineAt!.getTime() + 1000);
    await expect(
      saveResponses(db, student, attemptStart.attemptId, { [q2]: "reliable" }, afterDeadline),
    ).rejects.toMatchObject({ code: "deadline_passed" });
    expect(await autoSubmitExpired(db, afterDeadline)).toBeGreaterThanOrEqual(1);
    expect(await autoSubmitExpired(db, afterDeadline)).toBe(0);
    await expect(submitAttempt(db, student, attemptStart.attemptId)).rejects.toMatchObject({
      code: "already_submitted",
    });
    const result = await getAttemptResult(db, student, attemptStart.attemptId);
    expect(result).toMatchObject({ score: 1, maxScore: 3, autoSubmitted: true });
    expect(result.questions.find((q) => q.id === q2)).toMatchObject({ correct: false, answer: ["reliable"] });
    await expect(startAttempt(db, student, examId)).rejects.toMatchObject({ code: "no_attempts_left" });
    expect(list[0]).toMatchObject({ kind: "exam", attemptsUsed: 1 }); // started in the previous test
    await expect(getAttemptResult(db, outsider, attemptStart.attemptId)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("closed windows refuse new attempts", async () => {
    const closed = await saveAssessment(db, teacher, {
      courseId,
      kind: "quiz",
      titleAr: "كويز",
      titleEn: "Quiz",
      closesAt: new Date(Date.now() - 1000),
      opensAt: new Date(Date.now() - 2000),
      published: true,
    });
    await expect(startAttempt(db, student, closed.id)).rejects.toBeInstanceOf(AssessmentError);
  });
});

describe("file assignments (FR-082)", () => {
  it("students submit before the deadline; course assistants grade; graded work can't be replaced", async () => {
    const hw = await saveAssessment(db, teacher, {
      courseId,
      kind: "assignment",
      titleAr: "واجب",
      titleEn: "HW",
      maxScore: 10,
      published: true,
    });
    const [file] = await db
      .insert(files)
      .values({
        bucketKey: `submission/${P}1`,
        originalName: "a.pdf",
        mime: "application/pdf",
        size: 10,
        purpose: "submission",
        ownerId: student.id,
        uploaded: true,
      })
      .returning();
    const sub = await submitAssignment(db, student, hw.id, { fileId: file.id, text: "الحل" });
    expect((await listSubmissionsToGrade(db, helper)).map((r) => r.submission.id)).toContain(sub.id);
    expect(await listSubmissionsToGrade(db, outsider)).toEqual([]);
    await expect(gradeSubmission(db, outsider, sub.id, { score: 5 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(gradeSubmission(db, helper, sub.id, { score: 11 })).rejects.toBeTruthy();
    await gradeSubmission(db, helper, sub.id, { score: 8, feedback: "كويس" });
    await expect(submitAssignment(db, student, hw.id, { text: "نسخة جديدة" })).rejects.toMatchObject({
      code: "already_graded",
    });
  });
});
