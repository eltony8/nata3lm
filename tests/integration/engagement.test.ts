import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, inArray, like } from "drizzle-orm";
import { createDb } from "@/server/db/client";
import {
  auditLog,
  courses,
  emailOutbox,
  enrollments,
  lessons,
  notifications,
  pushSubscriptions,
  tracks,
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
import {
  getCourseProgress,
  listFavorites,
  listHistory,
  listMyLearning,
  pickContinueLesson,
  recordProgress,
  setFavorite,
} from "@/server/modules/engagement/service/engagement.service";
import {
  broadcast,
  deliverPending,
  getPreferences,
  listNotifications,
  markRead,
  savePushSubscription,
  setPreferences,
  unreadCount,
} from "@/server/modules/notifications/service/notifications.service";
import {
  answerQuestion,
  askQuestion,
  listLessonQuestions,
  listQaInbox,
  setQaHidden,
} from "@/server/modules/engagement/service/qa.service";
import { saveAssessment } from "@/server/modules/assessments/service/assessments.service";

const db = createDb(process.env.DATABASE_URL!);
const P = "ite-";
const mk = (id: string, roles: Actor["roles"]) => ({ id: `${P}${id}`, roles, email: `${P}${id}@nata3lm.test` });
const admin = mk("admin", ["super_admin"]);
const teacher = mk("teacher", ["teacher"]);
const helper = mk("helper", ["student"]);
const student = mk("student", ["student"]);
const outsider = mk("outsider", ["student"]);
let courseId = "";
let courseSlug = "";
let unitId = "";
let l1 = "";
let l2 = "";

async function cleanup() {
  const ids = (
    await db
      .select({ id: users.id })
      .from(users)
      .where(like(users.id, `${P}%`))
  ).map((u) => u.id);
  if (ids.length) await db.delete(enrollments).where(inArray(enrollments.userId, ids));
  await db.delete(courses).where(like(courses.slug, `${P}%`));
  await db.delete(auditLog).where(like(auditLog.actorId, `${P}%`));
  await db.delete(emailOutbox).where(like(emailOutbox.to, `${P}%`));
  if (ids.length) await db.delete(users).where(inArray(users.id, ids));
}

const kinds = async (userId: string) =>
  (await db.select({ kind: notifications.kind }).from(notifications).where(eq(notifications.userId, userId))).map(
    (n) => n.kind,
  );

beforeAll(async () => {
  await cleanup();
  for (const u of [admin, teacher, helper, student, outsider]) {
    await db.insert(users).values({ id: u.id, name: u.id, email: u.email, emailVerified: true });
    await db.insert(userRoles).values(u.roles.map((role) => ({ userId: u.id, role })));
  }
  const [qudurat] = await db.select().from(tracks).where(eq(tracks.slug, "qudurat"));
  courseSlug = `${P}course`;
  courseId = (
    await createCourse(db, teacher, {
      slug: courseSlug,
      kind: "track_course",
      trackId: qudurat.id,
      titleAr: "كورس",
      titleEn: "Course",
    })
  ).id;
  unitId = (await addUnit(db, teacher, courseId, { titleAr: "و", titleEn: "U" })).id;
  l1 = (await addLesson(db, teacher, unitId, { slug: "l1", titleAr: "د١", titleEn: "L1" })).id;
  l2 = (await addLesson(db, teacher, unitId, { slug: "l2", titleAr: "د٢", titleEn: "L2" })).id;
  // l1 has a video and text; l2 is text only.
  await db
    .update(lessons)
    .set({ video: { provider: "youtube", videoId: "dQw4w9WgXcQ" }, body: { version: 1, blocks: [] } })
    .where(eq(lessons.id, l1));
  await db
    .update(lessons)
    .set({ body: { version: 1, blocks: [] } })
    .where(eq(lessons.id, l2));
  await submitForReview(db, teacher, courseId);
  await decideReview(db, admin, courseId, "approved");
  await setCourseStaff(db, admin, courseId, { userId: helper.id, role: "assistant" });
  await db.insert(enrollments).values({ userId: student.id, courseId, source: "manual" });
});

afterAll(async () => {
  await cleanup();
  await db.$client.end();
});

describe("progress, continue, history (FR-090, FR-091)", () => {
  it("needs sign-in and access", async () => {
    await expect(recordProgress(db, null, l1, { videoBps: 100 })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(recordProgress(db, outsider, l1, { videoBps: 100 })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("shares only grow; a lesson completes when video and text are done", async () => {
    const t0 = new Date("2026-11-01T10:00:00Z");
    expect(
      await recordProgress(db, student, l1, { videoBps: 5000, positionSec: 300, watchedSec: 15 }, t0),
    ).toMatchObject({ completed: false, videoBps: 5000, positionSec: 300 });
    expect(await recordProgress(db, student, l1, { videoBps: 1000, readBps: 9500 }, t0)).toMatchObject({
      completed: false,
      videoBps: 5000,
      readBps: 9500,
    });
    expect(await recordProgress(db, student, l1, { videoBps: 9200 }, new Date("2026-11-01T10:05:00Z"))).toMatchObject({
      completed: true,
    });
    // Text-only lesson: passing the check completes it.
    await recordProgress(db, student, l2, { readBps: 2000 }, new Date("2026-11-01T09:00:00Z"));
    const course = await getCourseProgress(db, student, courseId);
    expect(course).toMatchObject({ totalLessons: 2, completedLessons: 1, percent: 50 });
    expect(course.continueLesson?.id).toBe(l2);
    expect(course.lessons.find((l) => l.lessonId === l1)).toMatchObject({ completed: true, positionSec: 300 });
  });

  it("my learning and history list the course, most recent first", async () => {
    const learning = await listMyLearning(db, student);
    expect(learning.find((c) => c.id === courseId)).toMatchObject({ percent: 50, locked: false });
    const history = await listHistory(db, student);
    expect(history.map((h) => h.lessonId)).toEqual([l1, l2]);
  });

  it("continue: the last opened lesson if unfinished, else the next unfinished one", () => {
    const ordered = [{ id: "a" }, { id: "b" }, { id: "c" }] as never[];
    const p = (lessonId: string, at: number, done = false) =>
      ({ lessonId, lastViewedAt: new Date(at), completedAt: done ? new Date(at) : null }) as never;
    expect(pickContinueLesson(ordered, [])).toMatchObject({ id: "a" });
    expect(pickContinueLesson(ordered, [p("b", 2)])).toMatchObject({ id: "b" });
    expect(pickContinueLesson(ordered, [p("a", 1, true), p("b", 2, true)])).toMatchObject({ id: "c" });
    expect(pickContinueLesson(ordered, [p("c", 3, true), p("a", 1)])).toMatchObject({ id: "a" });
    expect(pickContinueLesson(ordered, [p("a", 1, true), p("b", 1, true), p("c", 1, true)])).toBeNull();
  });
});

describe("favorites (FR-091)", () => {
  it("adds and removes; outsiders can't favorite locked lessons", async () => {
    await expect(setFavorite(db, outsider, l1, true)).rejects.toBeInstanceOf(ForbiddenError);
    await setFavorite(db, student, l1, true);
    await setFavorite(db, student, l1, true); // idempotent
    expect((await listFavorites(db, student)).map((f) => f.lessonId)).toEqual([l1]);
    await setFavorite(db, student, l1, false);
    expect(await listFavorites(db, student)).toEqual([]);
  });
});

describe("lesson Q&A (FR-092, RULE-013)", () => {
  let qid = "";

  it("enrolled students ask; staff are notified and see it in their inbox", async () => {
    await expect(askQuestion(db, outsider, l1, "ممكن أفهم دي؟")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listLessonQuestions(db, outsider, l1)).rejects.toBeInstanceOf(ForbiddenError);
    qid = (await askQuestion(db, student, l1, "ليه الـ stack بيبقى LIFO؟")).id;
    expect(await kinds(teacher.id)).toContain("new_question");
    expect(await kinds(helper.id)).toContain("new_question");
    expect((await listQaInbox(db, helper)).map((q) => q.id)).toContain(qid);
    expect(await listQaInbox(db, outsider)).toEqual([]);
  });

  it("students can't answer others' questions; staff answers notify the author and leave the inbox", async () => {
    await expect(answerQuestion(db, outsider, qid, "مش عارف")).rejects.toBeInstanceOf(ForbiddenError);
    await answerQuestion(db, helper, qid, "عشان آخر عنصر داخل هو أول واحد يطلع.");
    expect(await kinds(student.id)).toContain("question_answered");
    expect((await listQaInbox(db, teacher)).map((q) => q.id)).not.toContain(qid);
    // A follow-up from the author reopens it.
    await answerQuestion(db, student, qid, "طب والـ queue؟");
    expect((await listQaInbox(db, teacher)).map((q) => q.id)).toContain(qid);
    const list = await listLessonQuestions(db, student, l1);
    expect(list.canModerate).toBe(false);
    expect(list.questions[0]).toMatchObject({ id: qid, mine: true });
    expect(list.questions[0].answers.map((a) => a.byStaff)).toEqual([true, false]);
  });

  it("staff hide questions; students no longer see them", async () => {
    await expect(setQaHidden(db, student, { target: "question", id: qid, hidden: true })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await setQaHidden(db, teacher, { target: "question", id: qid, hidden: true });
    expect((await listLessonQuestions(db, student, l1)).questions).toEqual([]);
    expect((await listLessonQuestions(db, teacher, l1)).questions[0]).toMatchObject({ id: qid, hidden: true });
    expect((await listQaInbox(db, teacher)).map((q) => q.id)).not.toContain(qid);
  });
});

describe("notifications (FR-093, FR-106)", () => {
  it("events notify enrolled students: new lesson, published exam", async () => {
    await addLesson(db, teacher, unitId, { slug: "l3", titleAr: "د٣", titleEn: "L3" }).catch(async () =>
      // Teachers can't edit a published course; admins can.
      addLesson(db, admin, unitId, { slug: "l3", titleAr: "د٣", titleEn: "L3" }),
    );
    await saveAssessment(db, teacher, {
      courseId,
      kind: "quiz",
      titleAr: "كويز",
      titleEn: "Quiz",
      published: true,
    });
    const mine = await kinds(student.id);
    expect(mine).toEqual(expect.arrayContaining(["new_lesson", "exam_published"]));
    expect(await kinds(outsider.id)).toEqual([]);
  });

  it("bell: list, unread count, mark read (own rows only)", async () => {
    const list = await listNotifications(db, student);
    expect(list.unread).toBeGreaterThanOrEqual(3);
    const first = list.items[0].id;
    await markRead(db, outsider, [first]);
    expect(await unreadCount(db, student)).toBe(list.unread);
    await markRead(db, student, [first]);
    expect(await unreadCount(db, student)).toBe(list.unread - 1);
    await markRead(db, student);
    expect(await unreadCount(db, student)).toBe(0);
  });

  it("delivery honors preferences, sends push, drops expired subscriptions", async () => {
    await setPreferences(db, student, [{ kind: "new_lesson", email: false, push: true }]);
    expect((await getPreferences(db, student)).find((p) => p.kind === "new_lesson")).toEqual({
      kind: "new_lesson",
      email: false,
      push: true,
    });
    await savePushSubscription(db, student, {
      endpoint: "https://push.example.test/ok",
      keys: { p256dh: "k", auth: "a" },
    });
    await savePushSubscription(db, student, {
      endpoint: "https://push.example.test/gone",
      keys: { p256dh: "k", auth: "a" },
    });
    const sent: string[] = [];
    // Drain everything pending (other suites may have left rows too).
    for (let i = 0; i < 20; i++) {
      const r = await deliverPending(db, {
        limit: 500,
        push: async (sub, payload) => {
          sent.push(`${sub.endpoint} ${JSON.parse(payload).title}`);
          return sub.endpoint.endsWith("/gone") ? "gone" : "sent";
        },
      });
      if (r.emails + r.pushes + r.skipped + r.failed === 0) break;
    }
    const rows = await db.select().from(notifications).where(eq(notifications.userId, student.id));
    expect(rows.every((r) => r.emailState !== "pending" && r.pushState !== "pending")).toBe(true);
    expect(rows.find((r) => r.kind === "new_lesson")).toMatchObject({ emailState: "skipped", pushState: "sent" });
    expect(rows.find((r) => r.kind === "question_answered")).toMatchObject({ emailState: "sent" });
    expect(sent.some((s) => s.startsWith("https://push.example.test/ok"))).toBe(true);
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, student.id));
    expect(subs.map((s) => s.endpoint)).toEqual(["https://push.example.test/ok"]);
    const mails = await db
      .select()
      .from(emailOutbox)
      .where(and(eq(emailOutbox.to, student.email), eq(emailOutbox.kind, "notify.question_answered")));
    expect(mails).toHaveLength(1);
    expect(mails[0].html).toContain(`/ar/learn/${courseSlug}/l1#q-`);
    // Staff-only "new question" never emails.
    const teacherRows = await db.select().from(notifications).where(eq(notifications.userId, teacher.id));
    expect(teacherRows.find((r) => r.kind === "new_question")?.emailState).toBe("skipped");
    // Nothing is sent twice.
    const again = await deliverPending(db, { push: async () => "sent" });
    expect(again.emails + again.pushes).toBe(0);
    // Drains the whole local notification backlog, which grows across repeated seeds/E2E runs.
  }, 180_000);

  it("broadcast: admins only, to a course's students", async () => {
    await expect(
      broadcast(db, student, { audience: { type: "all" }, titleAr: "x", titleEn: "x" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const r = await broadcast(db, admin, {
      audience: { type: "course", courseId },
      titleAr: "مراجعة النهارده",
      titleEn: "Review session today",
      link: `/courses/${courseSlug}`,
    });
    expect(r.recipients).toBe(1);
    expect(await kinds(student.id)).toContain("broadcast");
    expect(await kinds(outsider.id)).not.toContain("broadcast");
  });
});
