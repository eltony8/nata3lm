import type { Db } from "@/server/db/client";
import { can, ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  hideInput,
  qaBodyInput,
  questionIdInput,
  type QaInboxItemDto,
  type QaThreadDto,
} from "@/server/modules/engagement/dto/qa.dto";
import { qaMapper } from "@/server/modules/engagement/mapper/qa.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { qaRepository as repo } from "@/server/modules/engagement/repository/qa.repository";
import {
  hasActiveEnrollment,
  lessonContext,
  staffRole,
  type Viewer,
} from "@/server/modules/lessons/service/lessons.service";
import { notify } from "@/server/modules/notifications/service/notifications.service";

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

const link = (courseSlug: string, lessonSlug: string, questionId: string) =>
  `/learn/${courseSlug}/${lessonSlug}#q-${questionId}`;

/** The lesson's questions with answers, newest first. Hidden posts only for moderators. */
export async function listLessonQuestions(db: Db, viewer: Viewer, lessonId: string): Promise<QaThreadDto> {
  const access = await qaRole(db, viewer, lessonId);
  if (!access || !viewer) throw new ForbiddenError("self");
  const mod = access.role === "moderator";
  const qs = await repo.questionsOfLesson(db, lessonId, mod);
  const answers = await repo.answersOf(
    db,
    qs.map((r) => r.q.id),
    mod,
  );
  return { canModerate: mod, questions: qaMapper.toQuestions(qs, answers, viewer.id) };
}

export async function askQuestion(db: Db, viewer: Viewer, lessonId: string, body: unknown, now = new Date()) {
  const access = await qaRole(db, viewer, lessonId);
  if (!access || !viewer) throw new ForbiddenError("self");
  const text = qaBodyInput.parse(body);
  const n = await repo.countQuestionsSince(db, viewer.id, new Date(now.getTime() - 24 * 3600 * 1000));
  if (n >= MAX_QUESTIONS_PER_DAY) throw new QaError("too_many");
  return db.transaction(async (tx) => {
    const q = await repo.insertQuestion(tx, {
      lessonId,
      courseId: access.course.id,
      authorId: viewer.id,
      body: text,
      // Staff questions (e.g. announcements in Q&A) don't need an answer.
      answeredAt: access.role === "moderator" ? now : null,
    });
    if (access.role === "student") {
      const staff = (await repo.staffIds(db, access.course.id)).filter((id) => id !== viewer.id);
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
  const id = questionIdInput.parse(questionId);
  const text = qaBodyInput.parse(body);
  const q = await repo.findQuestion(db, id);
  if (!q) throw new ForbiddenError("self");
  const access = await qaRole(db, viewer, q.lessonId);
  if (!access) throw new ForbiddenError("self");
  const isMod = access.role === "moderator";
  if (!isMod && q.authorId !== viewer.id) throw new ForbiddenError("self");
  if (q.hiddenAt) throw new QaError("hidden");
  return db.transaction(async (tx) => {
    const a = await repo.insertAnswer(tx, { questionId: id, authorId: viewer.id, body: text, byStaff: isMod });
    if (isMod) {
      await repo.setAnsweredAt(tx, id, q.answeredAt ?? now);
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
      await repo.setAnsweredAt(tx, id, null);
    }
    return { id: a.id };
  });
}

/** Course staff or admins hide/unhide a question or an answer (RULE-013). Audited. */
export async function setQaHidden(db: Db, actor: Actor | null, input: unknown, now = new Date()) {
  if (!actor) throw new ForbiddenError("self");
  const data = hideInput.parse(input);
  const lessonId =
    data.target === "question"
      ? ((await repo.findQuestion(db, data.id))?.lessonId ?? null)
      : await repo.lessonOfAnswer(db, data.id);
  if (!lessonId) throw new ForbiddenError("self");
  const access = await qaRole(db, { ...actor, email: "" }, lessonId);
  if (access?.role !== "moderator") throw new ForbiddenError("self");
  await db.transaction(async (tx) => {
    if (data.target === "question")
      await repo.setQuestionHidden(tx, data.id, data.hidden ? now : null, data.hidden ? actor.id : null);
    else await repo.setAnswerHidden(tx, data.id, data.hidden ? now : null);
    await auditRepository.insert(tx, {
      actorId: actor.id,
      action: data.hidden ? "qa.hide" : "qa.unhide",
      entity: data.target === "question" ? "lesson_questions" : "lesson_answers",
      entityId: data.id,
    });
  });
  return { hidden: data.hidden };
}

/** Staff inbox: unanswered, visible questions in the actor's courses (admins: all courses). Oldest first. */
export async function listQaInbox(db: Db, actor: Actor | null): Promise<QaInboxItemDto[]> {
  if (!actor) throw new ForbiddenError("self");
  const courseIds = can(actor, "courses.manage_any") ? null : await repo.staffCourseIds(db, actor.id);
  if (courseIds && !courseIds.length) return [];
  return repo.inbox(db, courseIds);
}
