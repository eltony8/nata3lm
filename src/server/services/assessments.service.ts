import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  assessments,
  attempts,
  auditLog,
  courseStaff,
  courses,
  files,
  questions,
  submissions,
  users,
} from "@/server/db/schema";
import { can, ForbiddenError, type Actor } from "@/server/permissions";
import { gradeAttempt, seededShuffle, validateQuestion, type QuestionType } from "@/lib/quiz";
import { CourseRuleError } from "./courses.service";
import { onAssessmentPublished, onSubmissionGraded } from "./notify-events.service";
import { award } from "./loyalty.service";
import { hasActiveEnrollment } from "./lessons.service";

/** Quizzes, timed exams and file assignments (FR-080–FR-082, RULE-023). */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

export class AssessmentError extends Error {
  constructor(
    public readonly code:
      | "not_open"
      | "closed"
      | "no_attempts_left"
      | "deadline_passed"
      | "already_submitted"
      | "not_published"
      | "no_access"
      | "already_graded",
  ) {
    super(code);
    this.name = "AssessmentError";
  }
}

async function staffRole(db: DbOrTx, courseId: string, userId: string) {
  const [row] = await db
    .select({ role: courseStaff.role })
    .from(courseStaff)
    .where(and(eq(courseStaff.courseId, courseId), eq(courseStaff.userId, userId)));
  return row?.role ?? null;
}

async function loadAssessment(db: DbOrTx, id: string) {
  const [a] = await db.select().from(assessments).where(eq(assessments.id, id));
  if (!a) throw new CourseRuleError("not_found");
  return a;
}

/** Authors: admins and the course's teachers. Graders: also the course's assistants. */
async function assertCanAuthor(db: DbOrTx, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if ((await staffRole(db, courseId, actor.id)) !== "teacher") throw new ForbiddenError("courses.manage_any");
  return actor;
}
async function assertCanGrade(db: DbOrTx, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if (!(await staffRole(db, courseId, actor.id))) throw new ForbiddenError("courses.manage_any");
  return actor;
}

async function assertStudentAccess(
  db: DbOrTx,
  actor: Actor | null,
  a: typeof assessments.$inferSelect,
): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any") || (await staffRole(db, a.courseId, actor.id))) return actor;
  const [course] = await db.select({ status: courses.status }).from(courses).where(eq(courses.id, a.courseId));
  if (course?.status !== "published" || !a.published) throw new AssessmentError("not_published");
  if (!(await hasActiveEnrollment(db, actor.id, a.courseId, a.lessonId ?? undefined)))
    throw new AssessmentError("no_access");
  return actor;
}

/* ───────────── Authoring ───────────── */

const assessmentInput = z
  .object({
    courseId: z.string().uuid(),
    lessonId: z.string().uuid().nullish(),
    kind: z.enum(["quiz", "exam", "assignment"]),
    titleAr: z.string().trim().min(2).max(200),
    titleEn: z.string().trim().min(2).max(200),
    instructionsAr: z.string().trim().max(4000).default(""),
    timeLimitSec: z.coerce
      .number()
      .int()
      .min(60)
      .max(6 * 3600)
      .nullish(),
    maxAttempts: z.coerce.number().int().min(1).max(20).nullish(),
    opensAt: z.coerce.date().nullish(),
    closesAt: z.coerce.date().nullish(),
    passBps: z.coerce.number().int().min(0).max(10_000).default(5000),
    showAnswers: z.enum(["never", "after_submit", "after_close"]).default("after_submit"),
    maxScore: z.coerce.number().int().min(1).max(1000).nullish(),
    published: z.boolean().default(false),
  })
  .superRefine((a, ctx) => {
    if (a.kind === "exam" && !a.timeLimitSec)
      ctx.addIssue({ code: "custom", path: ["timeLimitSec"], message: "exams need a time limit" });
    if (a.kind === "assignment" && !a.maxScore)
      ctx.addIssue({ code: "custom", path: ["maxScore"], message: "required" });
    if (a.opensAt && a.closesAt && a.closesAt <= a.opensAt)
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "after opensAt" });
  });

export async function saveAssessment(db: Db, actor: Actor | null, input: unknown, id?: string) {
  const data = assessmentInput.parse(input);
  return db.transaction(async (tx) => {
    const author = await assertCanAuthor(tx, actor, data.courseId);
    const values = {
      ...data,
      lessonId: data.lessonId ?? null,
      timeLimitSec: data.timeLimitSec ?? null,
      maxAttempts: data.maxAttempts ?? null,
      opensAt: data.opensAt ?? null,
      closesAt: data.closesAt ?? null,
      maxScore: data.maxScore ?? null,
    };
    let row;
    let wasPublished = false;
    if (id) {
      const before = await loadAssessment(tx, id);
      if (before.courseId !== data.courseId) throw new CourseRuleError("invalid_reference");
      wasPublished = before.published;
      [row] = await tx.update(assessments).set(values).where(eq(assessments.id, id)).returning();
    } else {
      [row] = await tx
        .insert(assessments)
        .values({ ...values, createdBy: author.id })
        .returning();
    }
    await tx.insert(auditLog).values({
      actorId: author.id,
      action: id ? "assessment.update" : "assessment.create",
      entity: "assessments",
      entityId: row.id,
      after: values,
    });
    if (row.published && !wasPublished) await onAssessmentPublished(tx, row.id);
    return row;
  });
}

export async function saveQuestion(
  db: Db,
  actor: Actor | null,
  assessmentId: string,
  input: unknown,
  questionId?: string,
) {
  return db.transaction(async (tx) => {
    const a = await loadAssessment(tx, assessmentId);
    const author = await assertCanAuthor(tx, actor, a.courseId);
    if (a.kind === "assignment") throw new CourseRuleError("invalid_reference");
    const q = validateQuestion(input as Parameters<typeof validateQuestion>[0]);
    if (questionId) {
      await tx
        .update(questions)
        .set(q)
        .where(and(eq(questions.id, questionId), eq(questions.assessmentId, assessmentId)));
      await tx.insert(auditLog).values({
        actorId: author.id,
        action: "question.update",
        entity: "assessments",
        entityId: assessmentId,
        after: { questionId },
      });
      return { id: questionId };
    }
    const [{ n }] = await tx.select({ n: count() }).from(questions).where(eq(questions.assessmentId, assessmentId));
    const [row] = await tx
      .insert(questions)
      .values({ ...q, assessmentId, position: n })
      .returning({ id: questions.id });
    await tx.insert(auditLog).values({
      actorId: author.id,
      action: "question.add",
      entity: "assessments",
      entityId: assessmentId,
      after: { questionId: row.id },
    });
    return row;
  });
}

export async function deleteQuestion(db: Db, actor: Actor | null, questionId: string) {
  await db.transaction(async (tx) => {
    const [q] = await tx.select().from(questions).where(eq(questions.id, questionId));
    if (!q) throw new CourseRuleError("not_found");
    const a = await loadAssessment(tx, q.assessmentId);
    const author = await assertCanAuthor(tx, actor, a.courseId);
    await tx.delete(questions).where(eq(questions.id, questionId));
    await tx
      .insert(auditLog)
      .values({ actorId: author.id, action: "question.delete", entity: "assessments", entityId: a.id, before: q });
  });
}

/** Full assessment with answers, for authors only. */
export async function getAssessmentForEditor(db: Db, actor: Actor | null, assessmentId: string) {
  const a = await loadAssessment(db, assessmentId);
  await assertCanAuthor(db, actor, a.courseId);
  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.assessmentId, assessmentId))
    .orderBy(asc(questions.position));
  return { assessment: a, questions: qs };
}

/* ───────────── Attempts (quizzes and exams) ───────────── */

/** Student-safe question payload: never contains `answer` or the explanation before results (INV-9). */
async function studentQuestions(db: DbOrTx, assessmentId: string, order: string[]) {
  const rows = await db
    .select({
      id: questions.id,
      type: questions.type,
      promptEn: questions.promptEn,
      promptAr: questions.promptAr,
      data: questions.data,
      points: questions.points,
    })
    .from(questions)
    .where(eq(questions.assessmentId, assessmentId));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return order.map((id) => byId.get(id)).filter((q): q is NonNullable<typeof q> => Boolean(q));
}

function windowState(a: typeof assessments.$inferSelect, now: Date) {
  if (a.opensAt && a.opensAt > now) return "not_open" as const;
  if (a.closesAt && a.closesAt <= now) return "closed" as const;
  return "open" as const;
}

/** Starts (or resumes) an attempt. The deadline is the time limit, capped by the closing time. */
export async function startAttempt(db: Db, actor: Actor | null, assessmentId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const a = await loadAssessment(tx, assessmentId);
    const student = await assertStudentAccess(tx, actor, a);
    if (a.kind === "assignment") throw new CourseRuleError("invalid_reference");
    const state = windowState(a, now);
    if (state !== "open") throw new AssessmentError(state);
    const mine = await tx
      .select()
      .from(attempts)
      .where(and(eq(attempts.assessmentId, a.id), eq(attempts.userId, student.id)))
      .orderBy(desc(attempts.startedAt));
    const open = mine.find((t) => !t.submittedAt && (!t.deadlineAt || t.deadlineAt > now));
    if (open)
      return {
        attemptId: open.id,
        deadlineAt: open.deadlineAt,
        questions: await studentQuestions(tx, a.id, open.questionOrder),
        responses: open.responses,
        resumed: true,
      };
    if (a.maxAttempts && mine.length >= a.maxAttempts) throw new AssessmentError("no_attempts_left");
    const ids = (
      await tx
        .select({ id: questions.id })
        .from(questions)
        .where(eq(questions.assessmentId, a.id))
        .orderBy(asc(questions.position))
    ).map((q) => q.id);
    const limitDeadline = a.timeLimitSec ? new Date(now.getTime() + a.timeLimitSec * 1000) : null;
    const deadlineAt =
      limitDeadline && a.closesAt
        ? limitDeadline < a.closesAt
          ? limitDeadline
          : a.closesAt
        : (limitDeadline ?? a.closesAt ?? null);
    const [row] = await tx
      .insert(attempts)
      .values({ assessmentId: a.id, userId: student.id, startedAt: now, deadlineAt, questionOrder: [] })
      .returning({ id: attempts.id });
    const order = a.kind === "exam" ? seededShuffle(ids, row.id) : ids;
    await tx.update(attempts).set({ questionOrder: order }).where(eq(attempts.id, row.id));
    return {
      attemptId: row.id,
      deadlineAt,
      questions: await studentQuestions(tx, a.id, order),
      responses: {},
      resumed: false,
    };
  });
}

const responsesInput = z.record(z.string().uuid(), z.unknown());

async function loadOwnAttempt(db: DbOrTx, actor: Actor | null, attemptId: string) {
  if (!actor) throw new ForbiddenError("self");
  const [t] = await db.select().from(attempts).where(eq(attempts.id, attemptId));
  if (!t || t.userId !== actor.id) throw new ForbiddenError("self");
  return t;
}

/** Autosave. Rejected after the server deadline (RULE-023) or once submitted. */
export async function saveResponses(db: Db, actor: Actor | null, attemptId: string, input: unknown, now = new Date()) {
  const responses = responsesInput.parse(input);
  const t = await loadOwnAttempt(db, actor, attemptId);
  if (t.submittedAt) throw new AssessmentError("already_submitted");
  if (t.deadlineAt && t.deadlineAt <= now) throw new AssessmentError("deadline_passed");
  const allowed = new Set(t.questionOrder);
  const clean = Object.fromEntries(Object.entries(responses).filter(([id]) => allowed.has(id)));
  await db
    .update(attempts)
    .set({ responses: { ...t.responses, ...clean } })
    .where(eq(attempts.id, attemptId));
}

async function finalize(tx: Tx, attemptId: string, auto: boolean, now: Date) {
  const [t] = await tx.select().from(attempts).where(eq(attempts.id, attemptId)).for("update");
  if (!t || t.submittedAt) return null;
  const qs = await tx
    .select({ id: questions.id, type: questions.type, answer: questions.answer, points: questions.points })
    .from(questions)
    .where(inArray(questions.id, t.questionOrder.length ? t.questionOrder : ["00000000-0000-0000-0000-000000000000"]));
  const g = gradeAttempt(
    qs.map((q) => ({ ...q, type: q.type as QuestionType })),
    t.responses,
  );
  await tx
    .update(attempts)
    .set({ submittedAt: now, autoSubmitted: auto, score: g.score, maxScore: g.maxScore })
    .where(eq(attempts.id, attemptId));
  // Loyalty: passing an assessment earns points once per assessment (not per attempt).
  const [a] = await tx
    .select({ passBps: assessments.passBps })
    .from(assessments)
    .where(eq(assessments.id, t.assessmentId));
  if (a && g.maxScore > 0 && (g.score * 10_000) / g.maxScore >= a.passBps)
    await award(tx, t.userId, "quiz_passed", t.assessmentId);
  return g;
}

/**
 * Submits and grades on the server. Responses sent with a late submit are ignored: only what was
 * saved before the deadline counts.
 */
export async function submitAttempt(
  db: Db,
  actor: Actor | null,
  attemptId: string,
  finalResponses?: unknown,
  now = new Date(),
) {
  const t = await loadOwnAttempt(db, actor, attemptId);
  if (t.submittedAt) throw new AssessmentError("already_submitted");
  const late = Boolean(t.deadlineAt && t.deadlineAt <= now);
  if (finalResponses && !late) await saveResponses(db, actor, attemptId, finalResponses, now);
  const g = await db.transaction((tx) => finalize(tx, attemptId, late, now));
  return { score: g?.score ?? 0, maxScore: g?.maxScore ?? 0, late };
}

/** Worker job: auto-submits every attempt whose deadline has passed (idempotent). */
export async function autoSubmitExpired(db: Db, now = new Date()) {
  const due = await db
    .select({ id: attempts.id })
    .from(attempts)
    .where(and(isNull(attempts.submittedAt), isNotNull(attempts.deadlineAt), lte(attempts.deadlineAt, now)));
  let n = 0;
  for (const { id } of due) if (await db.transaction((tx) => finalize(tx, id, true, now))) n++;
  return n;
}

/** Results with explanations; correct answers only when the assessment's policy allows (show_answers). */
export async function getAttemptResult(db: Db, actor: Actor | null, attemptId: string, now = new Date()) {
  const t = await loadOwnAttempt(db, actor, attemptId);
  if (!t.submittedAt) throw new AssessmentError("not_open");
  const a = await loadAssessment(db, t.assessmentId);
  const reveal =
    a.showAnswers === "after_submit" || (a.showAnswers === "after_close" && Boolean(a.closesAt && a.closesAt <= now));
  const qs = await db
    .select()
    .from(questions)
    .where(inArray(questions.id, t.questionOrder.length ? t.questionOrder : ["00000000-0000-0000-0000-000000000000"]));
  const g = gradeAttempt(
    qs.map((q) => ({ id: q.id, type: q.type as QuestionType, answer: q.answer, points: q.points })),
    t.responses,
  );
  const byId = new Map(qs.map((q) => [q.id, q]));
  return {
    score: t.score ?? g.score,
    maxScore: t.maxScore ?? g.maxScore,
    passed: (t.maxScore ?? g.maxScore) > 0 && ((t.score ?? g.score) * 10_000) / (t.maxScore ?? g.maxScore) >= a.passBps,
    autoSubmitted: t.autoSubmitted,
    questions: t.questionOrder.map((id) => {
      const q = byId.get(id)!;
      const r = g.results.find((x) => x.questionId === id)!;
      return {
        id,
        type: q.type,
        promptEn: q.promptEn,
        promptAr: q.promptAr,
        data: q.data,
        response: t.responses[id] ?? null,
        correct: r.correct,
        explanationAr: reveal ? q.explanationAr : null,
        answer: reveal ? q.answer : null,
      };
    }),
  };
}

/** Published assessments of a course for an enrolled student, with their attempt summary. */
export async function listCourseAssessments(db: Db, actor: Actor | null, courseId: string) {
  if (!actor) throw new ForbiddenError("self");
  const list = await db
    .select()
    .from(assessments)
    .where(and(eq(assessments.courseId, courseId), eq(assessments.published, true)))
    .orderBy(asc(assessments.createdAt));
  const out = [];
  for (const a of list) {
    try {
      await assertStudentAccess(db, actor, a);
    } catch {
      continue;
    }
    const mine = await db
      .select()
      .from(attempts)
      .where(and(eq(attempts.assessmentId, a.id), eq(attempts.userId, actor.id)));
    const [sub] = await db
      .select()
      .from(submissions)
      .where(and(eq(submissions.assessmentId, a.id), eq(submissions.userId, actor.id)));
    out.push({
      id: a.id,
      kind: a.kind,
      titleAr: a.titleAr,
      titleEn: a.titleEn,
      opensAt: a.opensAt,
      closesAt: a.closesAt,
      timeLimitSec: a.timeLimitSec,
      maxAttempts: a.maxAttempts,
      window: windowState(a, new Date()),
      attemptsUsed: mine.length,
      best: mine.reduce<number | null>((b, t) => (t.score === null ? b : Math.max(b ?? 0, t.score)), null),
      submission: sub ? { submittedAt: sub.submittedAt, score: sub.score, graded: Boolean(sub.gradedAt) } : null,
    });
  }
  return out;
}

/* ───────────── File assignments (FR-082) ───────────── */

const submissionInput = z
  .object({ fileId: z.string().uuid().nullish(), text: z.string().trim().max(20_000).nullish() })
  .refine((s) => s.fileId || s.text, "file or text");

export async function submitAssignment(
  db: Db,
  actor: Actor | null,
  assessmentId: string,
  input: unknown,
  now = new Date(),
) {
  const data = submissionInput.parse(input);
  return db.transaction(async (tx) => {
    const a = await loadAssessment(tx, assessmentId);
    const student = await assertStudentAccess(tx, actor, a);
    if (a.kind !== "assignment") throw new CourseRuleError("invalid_reference");
    const state = windowState(a, now);
    if (state !== "open") throw new AssessmentError(state);
    if (data.fileId) {
      const [f] = await tx.select().from(files).where(eq(files.id, data.fileId));
      if (!f || f.ownerId !== student.id || f.purpose !== "submission" || !f.uploaded)
        throw new CourseRuleError("invalid_reference");
    }
    const [existing] = await tx
      .select()
      .from(submissions)
      .where(and(eq(submissions.assessmentId, a.id), eq(submissions.userId, student.id)));
    if (existing?.gradedAt) throw new AssessmentError("already_graded");
    const values = { fileId: data.fileId ?? null, text: data.text ?? null, submittedAt: now };
    const [row] = existing
      ? await tx
          .update(submissions)
          .set(values)
          .where(eq(submissions.id, existing.id))
          .returning({ id: submissions.id })
      : await tx
          .insert(submissions)
          .values({ ...values, assessmentId: a.id, userId: student.id })
          .returning({ id: submissions.id });
    await tx.insert(auditLog).values({
      actorId: student.id,
      action: "submission.submit",
      entity: "submissions",
      entityId: row.id,
      after: { assessmentId },
    });
    return row;
  });
}

const gradeInput = z.object({
  score: z.coerce.number().int().min(0),
  feedback: z.string().trim().max(4000).default(""),
});

export async function gradeSubmission(db: Db, actor: Actor | null, submissionId: string, input: unknown) {
  const data = gradeInput.parse(input);
  return db.transaction(async (tx) => {
    const [s] = await tx.select().from(submissions).where(eq(submissions.id, submissionId));
    if (!s) throw new CourseRuleError("not_found");
    const a = await loadAssessment(tx, s.assessmentId);
    const grader = await assertCanGrade(tx, actor, a.courseId);
    if (a.maxScore !== null && data.score > a.maxScore) throw new CourseRuleError("invalid_reference");
    await tx
      .update(submissions)
      .set({ score: data.score, feedback: data.feedback, gradedBy: grader.id, gradedAt: new Date() })
      .where(eq(submissions.id, submissionId));
    await tx.insert(auditLog).values({
      actorId: grader.id,
      action: "submission.grade",
      entity: "submissions",
      entityId: submissionId,
      after: data,
    });
    await onSubmissionGraded(tx, s.userId, s.assessmentId, data.score);
    return { userId: s.userId };
  });
}

/** Ungraded submissions for courses the actor grades (admins: all). */
export async function listSubmissionsToGrade(db: Db, actor: Actor | null) {
  if (!actor) throw new ForbiddenError("self");
  const courseIds = can(actor, "courses.manage_any")
    ? null
    : (await db.select({ id: courseStaff.courseId }).from(courseStaff).where(eq(courseStaff.userId, actor.id))).map(
        (r) => r.id,
      );
  if (courseIds && !courseIds.length) return [];
  return db
    .select({
      submission: submissions,
      assessment: {
        id: assessments.id,
        titleAr: assessments.titleAr,
        titleEn: assessments.titleEn,
        maxScore: assessments.maxScore,
        courseId: assessments.courseId,
      },
      studentName: users.name,
      courseTitleAr: courses.titleAr,
      courseTitleEn: courses.titleEn,
      fileName: files.originalName,
    })
    .from(submissions)
    .innerJoin(assessments, eq(assessments.id, submissions.assessmentId))
    .innerJoin(users, eq(users.id, submissions.userId))
    .innerJoin(courses, eq(courses.id, assessments.courseId))
    .leftJoin(files, eq(files.id, submissions.fileId))
    .where(and(isNull(submissions.gradedAt), courseIds ? inArray(assessments.courseId, courseIds) : undefined))
    .orderBy(asc(submissions.submittedAt))
    .limit(200);
}

/** Signed (10 min) URL of a submission's file: the student who submitted it, or the course's staff/admins. Audited. */
export async function getSubmissionFileUrl(db: Db, actor: Actor | null, submissionId: string) {
  if (!actor) throw new ForbiddenError("self");
  const [s] = await db.select().from(submissions).where(eq(submissions.id, submissionId));
  if (!s?.fileId) throw new CourseRuleError("not_found");
  if (s.userId !== actor.id) {
    const a = await loadAssessment(db, s.assessmentId);
    await assertCanGrade(db, actor, a.courseId);
  }
  const [file] = await db.select().from(files).where(eq(files.id, s.fileId));
  await db
    .insert(auditLog)
    .values({ actorId: actor.id, action: "submission.file_view", entity: "submissions", entityId: submissionId });
  const { signDownload } = await import("@/server/integrations/storage");
  return signDownload(file.bucketKey, { filename: file.originalName, inline: true });
}

/* ───────────── Screens (T-010) ───────────── */

/**
 * One assessment for its student page: settings (no questions), window state, the student's own
 * attempts and assignment submission (with feedback once graded). Staff and admins can open it too.
 */
export async function getAssessmentOverview(db: Db, actor: Actor | null, assessmentId: string, now = new Date()) {
  const a = await loadAssessment(db, assessmentId);
  const viewer = await assertStudentAccess(db, actor, a);
  const [course] = await db
    .select({ id: courses.id, slug: courses.slug, titleAr: courses.titleAr, titleEn: courses.titleEn })
    .from(courses)
    .where(eq(courses.id, a.courseId));
  const [{ n: questionCount }] = await db
    .select({ n: count() })
    .from(questions)
    .where(eq(questions.assessmentId, a.id));
  const mine = await db
    .select({
      id: attempts.id,
      startedAt: attempts.startedAt,
      deadlineAt: attempts.deadlineAt,
      submittedAt: attempts.submittedAt,
      score: attempts.score,
      maxScore: attempts.maxScore,
    })
    .from(attempts)
    .where(and(eq(attempts.assessmentId, a.id), eq(attempts.userId, viewer.id)))
    .orderBy(desc(attempts.startedAt));
  const [sub] = await db
    .select({ s: submissions, fileName: files.originalName })
    .from(submissions)
    .leftJoin(files, eq(files.id, submissions.fileId))
    .where(and(eq(submissions.assessmentId, a.id), eq(submissions.userId, viewer.id)));
  const open = mine.find((t) => !t.submittedAt && (!t.deadlineAt || t.deadlineAt > now));
  return {
    assessment: {
      id: a.id,
      kind: a.kind,
      titleAr: a.titleAr,
      titleEn: a.titleEn,
      instructionsAr: a.instructionsAr,
      timeLimitSec: a.timeLimitSec,
      maxAttempts: a.maxAttempts,
      opensAt: a.opensAt,
      closesAt: a.closesAt,
      passBps: a.passBps,
      maxScore: a.maxScore,
      questionCount,
    },
    course,
    window: windowState(a, now),
    attempts: mine,
    openAttemptId: open?.id ?? null,
    attemptsLeft: a.maxAttempts === null ? null : Math.max(0, a.maxAttempts - mine.length),
    submission: sub
      ? {
          id: sub.s.id,
          text: sub.s.text,
          fileName: sub.fileName,
          submittedAt: sub.s.submittedAt,
          score: sub.s.score,
          feedback: sub.s.gradedAt ? sub.s.feedback : null,
          graded: Boolean(sub.s.gradedAt),
        }
      : null,
  };
}

/**
 * The exam/quiz screen after a reload: the attempt's questions (no answers) and saved responses.
 * `submitted: true` means the page should go to the results.
 */
export async function getAttemptForRunner(db: Db, actor: Actor | null, attemptId: string, now = new Date()) {
  const t = await loadOwnAttempt(db, actor, attemptId);
  const a = await loadAssessment(db, t.assessmentId);
  const expired = Boolean(t.deadlineAt && t.deadlineAt <= now);
  return {
    attemptId: t.id,
    submitted: Boolean(t.submittedAt) || expired,
    assessment: { id: a.id, kind: a.kind, titleAr: a.titleAr, titleEn: a.titleEn, courseId: a.courseId },
    deadlineAt: t.deadlineAt,
    questions: t.submittedAt || expired ? [] : await studentQuestions(db, a.id, t.questionOrder),
    responses: t.responses,
  };
}

/** Every assessment of a course for its authors (drafts included), with question and pending counts. */
export async function listAssessmentsForAuthor(db: Db, actor: Actor | null, courseId: string) {
  await assertCanAuthor(db, actor, courseId);
  const list = await db
    .select()
    .from(assessments)
    .where(eq(assessments.courseId, courseId))
    .orderBy(asc(assessments.createdAt));
  const out = [];
  for (const a of list) {
    const [{ n }] = await db.select({ n: count() }).from(questions).where(eq(questions.assessmentId, a.id));
    const [{ p }] = await db
      .select({ p: count() })
      .from(submissions)
      .where(and(eq(submissions.assessmentId, a.id), isNull(submissions.gradedAt)));
    out.push({ ...a, questionCount: n, ungraded: p });
  }
  return out;
}
