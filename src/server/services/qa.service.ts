import { and, asc, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import { auditLog, courseStaff, courses, lessonAnswers, lessonQuestions, lessons, users } from "@/server/db/schema";
import { can, ForbiddenError, type Actor } from "@/server/permissions";
import { hasActiveEnrollment, lessonContext, staffRole, type Viewer } from "./lessons.service";
import { notify } from "./notifications.service";

/**
 * Lesson Q&A (FR-092, RULE-013). Questions are visible to every student enrolled in the course
 * and to its staff. Course teachers/assistants (and admins) answer and can hide posts.
 * A question stays in the staff inbox until staff answer it; a follow-up by its author reopens it.
 */

export class QaError extends Error {
  constructor(public readonly code: "too_many" | "hidden") {
    super(code);
    this.name = "QaError";
  }
}

const MAX_QUESTIONS_PER_DAY = 20;
const bodyInput = z.string().trim().min(3).max(4000);

type Role = "moderator" | "student";

/** Who may take part in a lesson's Q&A, and as what. Null = no access. */
async function qaRole(db: Db, viewer: Viewer, lessonId: string) {
  if (!viewer) return null;
  const ctx = await lessonContext(db, lessonId);
  if (can(viewer, "courses.manage_any") || (await staffRole(db, ctx.course.id, viewer.id)))
    return { role: "moderator" as Role, ...ctx };
  if (ctx.course.status !== "published") return null;
  if (await hasActiveEnrollment(db, viewer.id, ctx.course.id, lessonId)) return { role: "student" as Role, ...ctx };
  return null;
}

async function courseStaffIds(db: Db, courseId: string) {
  const rows = await db.select({ id: courseStaff.userId }).from(courseStaff).where(eq(courseStaff.courseId, courseId));
  return rows.map((r) => r.id);
}

const link = (courseSlug: string, lessonSlug: string, questionId: string) =>
  `/learn/${courseSlug}/${lessonSlug}#q-${questionId}`;

/** The lesson's questions with answers, newest first. Hidden posts only for moderators. */
export async function listLessonQuestions(db: Db, viewer: Viewer, lessonId: string) {
  const access = await qaRole(db, viewer, lessonId);
  if (!access) throw new ForbiddenError("self");
  const mod = access.role === "moderator";
  const qs = await db
    .select({ q: lessonQuestions, authorName: users.name })
    .from(lessonQuestions)
    .innerJoin(users, eq(users.id, lessonQuestions.authorId))
    .where(and(eq(lessonQuestions.lessonId, lessonId), mod ? undefined : isNull(lessonQuestions.hiddenAt)))
    .orderBy(desc(lessonQuestions.createdAt))
    .limit(200);
  const answers = qs.length
    ? await db
        .select({ a: lessonAnswers, authorName: users.name })
        .from(lessonAnswers)
        .innerJoin(users, eq(users.id, lessonAnswers.authorId))
        .where(
          and(
            inArray(
              lessonAnswers.questionId,
              qs.map((r) => r.q.id),
            ),
            mod ? undefined : isNull(lessonAnswers.hiddenAt),
          ),
        )
        .orderBy(asc(lessonAnswers.createdAt))
    : [];
  return {
    canModerate: mod,
    questions: qs.map(({ q, authorName }) => ({
      id: q.id,
      body: q.body,
      authorName,
      mine: q.authorId === viewer!.id,
      hidden: Boolean(q.hiddenAt),
      answered: Boolean(q.answeredAt),
      createdAt: q.createdAt,
      answers: answers
        .filter((r) => r.a.questionId === q.id)
        .map(({ a, authorName: name }) => ({
          id: a.id,
          body: a.body,
          authorName: name,
          byStaff: a.byStaff,
          mine: a.authorId === viewer!.id,
          hidden: Boolean(a.hiddenAt),
          createdAt: a.createdAt,
        })),
    })),
  };
}

export async function askQuestion(db: Db, viewer: Viewer, lessonId: string, body: unknown, now = new Date()) {
  const access = await qaRole(db, viewer, lessonId);
  if (!access || !viewer) throw new ForbiddenError("self");
  const text = bodyInput.parse(body);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(lessonQuestions)
    .where(
      and(
        eq(lessonQuestions.authorId, viewer.id),
        gt(lessonQuestions.createdAt, new Date(now.getTime() - 24 * 3600 * 1000)),
      ),
    );
  if (n >= MAX_QUESTIONS_PER_DAY) throw new QaError("too_many");
  return db.transaction(async (tx) => {
    const [q] = await tx
      .insert(lessonQuestions)
      .values({
        lessonId,
        courseId: access.course.id,
        authorId: viewer.id,
        body: text,
        // Staff questions (e.g. announcements in Q&A) don't need an answer.
        answeredAt: access.role === "moderator" ? now : null,
      })
      .returning();
    if (access.role === "student") {
      const staff = (await courseStaffIds(db, access.course.id)).filter((id) => id !== viewer.id);
      await notify(tx, staff, {
        kind: "new_question",
        titleAr: `سؤال جديد في ${access.lesson.titleAr}`,
        titleEn: `New question in ${access.lesson.titleEn}`,
        bodyAr: text.slice(0, 200),
        bodyEn: text.slice(0, 200),
        link: link(access.course.slug, access.lesson.slug, q.id),
      });
    }
    return { id: q.id };
  });
}

/** Staff answer any question; the question's author can add a follow-up (which reopens it). */
export async function answerQuestion(db: Db, viewer: Viewer, questionId: string, body: unknown, now = new Date()) {
  if (!viewer) throw new ForbiddenError("self");
  const id = z.uuid().parse(questionId);
  const text = bodyInput.parse(body);
  const [q] = await db.select().from(lessonQuestions).where(eq(lessonQuestions.id, id));
  if (!q) throw new ForbiddenError("self");
  const access = await qaRole(db, viewer, q.lessonId);
  if (!access) throw new ForbiddenError("self");
  const isMod = access.role === "moderator";
  if (!isMod && q.authorId !== viewer.id) throw new ForbiddenError("self");
  if (q.hiddenAt) throw new QaError("hidden");
  return db.transaction(async (tx) => {
    const [a] = await tx
      .insert(lessonAnswers)
      .values({ questionId: id, authorId: viewer.id, body: text, byStaff: isMod })
      .returning({ id: lessonAnswers.id });
    if (isMod) {
      await tx
        .update(lessonQuestions)
        .set({ answeredAt: q.answeredAt ?? now })
        .where(eq(lessonQuestions.id, id));
      if (q.authorId !== viewer.id)
        await notify(tx, [q.authorId], {
          kind: "question_answered",
          titleAr: `في رد على سؤالك في ${access.lesson.titleAr}`,
          titleEn: `Your question in ${access.lesson.titleEn} got an answer`,
          bodyAr: text.slice(0, 200),
          bodyEn: text.slice(0, 200),
          link: link(access.course.slug, access.lesson.slug, id),
        });
    } else {
      // Follow-up from the author: back to the staff inbox.
      await tx.update(lessonQuestions).set({ answeredAt: null }).where(eq(lessonQuestions.id, id));
    }
    return { id: a.id };
  });
}

const hideInput = z.object({
  target: z.enum(["question", "answer"]),
  id: z.uuid(),
  hidden: z.boolean(),
});

/** Course staff or admins hide/unhide a question or an answer (RULE-013). Audited. */
export async function setQaHidden(db: Db, actor: Actor | null, input: unknown, now = new Date()) {
  if (!actor) throw new ForbiddenError("self");
  const data = hideInput.parse(input);
  let lessonId: string;
  if (data.target === "question") {
    const [q] = await db.select().from(lessonQuestions).where(eq(lessonQuestions.id, data.id));
    if (!q) throw new ForbiddenError("self");
    lessonId = q.lessonId;
  } else {
    const [row] = await db
      .select({ lessonId: lessonQuestions.lessonId })
      .from(lessonAnswers)
      .innerJoin(lessonQuestions, eq(lessonQuestions.id, lessonAnswers.questionId))
      .where(eq(lessonAnswers.id, data.id));
    if (!row) throw new ForbiddenError("self");
    lessonId = row.lessonId;
  }
  const access = await qaRole(db, { ...actor, email: "" }, lessonId);
  if (access?.role !== "moderator") throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    if (data.target === "question")
      await tx
        .update(lessonQuestions)
        .set({ hiddenAt: data.hidden ? now : null, hiddenBy: data.hidden ? actor.id : null })
        .where(eq(lessonQuestions.id, data.id));
    else
      await tx
        .update(lessonAnswers)
        .set({ hiddenAt: data.hidden ? now : null })
        .where(eq(lessonAnswers.id, data.id));
    await tx.insert(auditLog).values({
      actorId: actor.id,
      action: data.hidden ? "qa.hide" : "qa.unhide",
      entity: data.target === "question" ? "lesson_questions" : "lesson_answers",
      entityId: data.id,
    });
  });
  return { hidden: data.hidden };
}

/** Staff inbox: unanswered, visible questions in the actor's courses (admins: all courses). Oldest first. */
export async function listQaInbox(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const admin = can(actor, "courses.manage_any");
  const courseIds = admin
    ? null
    : (await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, actor.id))).map(
        (r) => r.id,
      );
  if (courseIds && !courseIds.length) return [];
  return db
    .select({
      id: lessonQuestions.id,
      body: lessonQuestions.body,
      createdAt: lessonQuestions.createdAt,
      authorName: users.name,
      lessonSlug: lessons.slug,
      lessonTitleAr: lessons.titleAr,
      lessonTitleEn: lessons.titleEn,
      courseSlug: courses.slug,
      courseTitleAr: courses.titleAr,
      courseTitleEn: courses.titleEn,
    })
    .from(lessonQuestions)
    .innerJoin(users, eq(users.id, lessonQuestions.authorId))
    .innerJoin(lessons, eq(lessons.id, lessonQuestions.lessonId))
    .innerJoin(courses, eq(courses.id, lessonQuestions.courseId))
    .where(
      and(
        isNull(lessonQuestions.answeredAt),
        isNull(lessonQuestions.hiddenAt),
        courseIds ? inArray(lessonQuestions.courseId, courseIds) : undefined,
      ),
    )
    .orderBy(asc(lessonQuestions.createdAt))
    .limit(200);
}
