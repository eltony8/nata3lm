import type { Db } from "@/server/db/client";
import { can, ForbiddenError, type Actor } from "@/server/common/permissions";
import { gradeAttempt, seededShuffle, validateQuestion, type QuestionType } from "@shared/quiz";
import {
  assessmentInput,
  gradeInput,
  responsesInput,
  submissionInput,
  type WindowState,
} from "@/server/modules/assessments/dto/assessments.dto";
import { assessmentsMapper } from "@/server/modules/assessments/mapper/assessments.mapper";
import {
  assessmentsRepository as repo,
  type AssessmentRow,
} from "@/server/modules/assessments/repository/assessments.repository";
import { auditRepository } from "@/server/common/audit.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { CourseRuleError } from "@/server/modules/catalog/service/courses.service";
import {
  onAssessmentPublished,
  onSubmissionGraded,
} from "@/server/modules/notifications/service/notify-events.service";
import { award } from "@/server/modules/loyalty/service/loyalty.service";
import { hasActiveEnrollment } from "@/server/modules/lessons/service/lessons.service";
import { signedFileUrl } from "@/server/modules/lessons/service/files.service";

/** Quizzes, timed exams and file assignments (FR-080–FR-082, RULE-023). */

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

async function loadAssessment(db: Executor, id: string) {
  const a = await repo.findById(db, id);
  if (!a) throw new CourseRuleError("not_found");
  return a;
}

/** Authors: admins and the course's teachers. Graders: also the course's assistants. */
async function assertCanAuthor(db: Executor, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if ((await repo.staffRole(db, courseId, actor.id)) !== "teacher") throw new ForbiddenError("courses.manage_any");
  return actor;
}
async function assertCanGrade(db: Executor, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if (!(await repo.staffRole(db, courseId, actor.id))) throw new ForbiddenError("courses.manage_any");
  return actor;
}

async function assertStudentAccess(db: Executor, actor: Actor | null, a: AssessmentRow): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any") || (await repo.staffRole(db, a.courseId, actor.id))) return actor;
  if ((await repo.courseStatus(db, a.courseId)) !== "published" || !a.published)
    throw new AssessmentError("not_published");
  if (!(await hasActiveEnrollment(db, actor.id, a.courseId, a.lessonId ?? undefined)))
    throw new AssessmentError("no_access");
  return actor;
}

/* ───────────── Authoring ───────────── */

export async function saveAssessment(db: Db, actor: Actor | null, input: unknown, id?: string) {
  const data = assessmentInput.parse(input);
  return db.transaction(async (tx) => {
    const author = await assertCanAuthor(tx, actor, data.courseId);
    const values = assessmentsMapper.toValues(data);
    let row;
    let wasPublished = false;
    if (id) {
      const before = await loadAssessment(tx, id);
      if (before.courseId !== data.courseId) throw new CourseRuleError("invalid_reference");
      wasPublished = before.published;
      row = await repo.update(tx, id, values);
    } else {
      row = await repo.insert(tx, { ...values, createdBy: author.id });
    }
    await auditRepository.insert(tx, {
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
      await repo.updateQuestion(tx, assessmentId, questionId, q);
      await auditRepository.insert(tx, {
        actorId: author.id,
        action: "question.update",
        entity: "assessments",
        entityId: assessmentId,
        after: { questionId },
      });
      return { id: questionId };
    }
    const row = await repo.insertQuestion(tx, {
      ...q,
      assessmentId,
      position: await repo.countQuestions(tx, assessmentId),
    });
    await auditRepository.insert(tx, {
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
    const q = await repo.findQuestion(tx, questionId);
    if (!q) throw new CourseRuleError("not_found");
    const a = await loadAssessment(tx, q.assessmentId);
    const author = await assertCanAuthor(tx, actor, a.courseId);
    await repo.deleteQuestion(tx, questionId);
    await auditRepository.insert(tx, {
      actorId: author.id,
      action: "question.delete",
      entity: "assessments",
      entityId: a.id,
      before: q,
    });
  });
}

/** Full assessment with answers, for authors only. */
export async function getAssessmentForEditor(db: Db, actor: Actor | null, assessmentId: string) {
  const a = await loadAssessment(db, assessmentId);
  await assertCanAuthor(db, actor, a.courseId);
  return { assessment: a, questions: await repo.questionsOf(db, assessmentId) };
}

/* ───────────── Attempts (quizzes and exams) ───────────── */

/** Student-safe question payload: never contains `answer` or the explanation before results (INV-9). */
async function studentQuestions(db: Executor, assessmentId: string, order: string[]) {
  const rows = await repo.safeQuestionsOf(db, assessmentId);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return order.map((id) => byId.get(id)).filter((q): q is NonNullable<typeof q> => Boolean(q));
}

function windowState(a: AssessmentRow, now: Date): WindowState {
  if (a.opensAt && a.opensAt > now) return "not_open";
  if (a.closesAt && a.closesAt <= now) return "closed";
  return "open";
}

/** Starts (or resumes) an attempt. The deadline is the time limit, capped by the closing time. */
export async function startAttempt(db: Db, actor: Actor | null, assessmentId: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const a = await loadAssessment(tx, assessmentId);
    const student = await assertStudentAccess(tx, actor, a);
    if (a.kind === "assignment") throw new CourseRuleError("invalid_reference");
    const state = windowState(a, now);
    if (state !== "open") throw new AssessmentError(state);
    const mine = await repo.attemptsOf(tx, a.id, student.id);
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
    const ids = (await repo.questionsOf(tx, a.id)).map((q) => q.id);
    const limitDeadline = a.timeLimitSec ? new Date(now.getTime() + a.timeLimitSec * 1000) : null;
    const deadlineAt =
      limitDeadline && a.closesAt
        ? limitDeadline < a.closesAt
          ? limitDeadline
          : a.closesAt
        : (limitDeadline ?? a.closesAt ?? null);
    const attemptId = await repo.insertAttempt(tx, {
      assessmentId: a.id,
      userId: student.id,
      startedAt: now,
      deadlineAt,
      questionOrder: [],
    });
    const order = a.kind === "exam" ? seededShuffle(ids, attemptId) : ids;
    await repo.updateAttempt(tx, attemptId, { questionOrder: order });
    return {
      attemptId,
      deadlineAt,
      questions: await studentQuestions(tx, a.id, order),
      responses: {},
      resumed: false,
    };
  });
}

async function loadOwnAttempt(db: Executor, actor: Actor | null, attemptId: string) {
  if (!actor) throw new ForbiddenError("self");
  const t = await repo.findAttempt(db, attemptId);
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
  await repo.updateAttempt(db, attemptId, { responses: { ...t.responses, ...clean } });
}

async function finalize(tx: Tx, attemptId: string, auto: boolean, now: Date) {
  const t = await repo.findAttemptForUpdate(tx, attemptId);
  if (!t || t.submittedAt) return null;
  const qs = await repo.questionsByIds(tx, t.questionOrder);
  const g = gradeAttempt(
    qs.map((q) => ({ id: q.id, type: q.type as QuestionType, answer: q.answer, points: q.points })),
    t.responses,
  );
  await repo.updateAttempt(tx, attemptId, {
    submittedAt: now,
    autoSubmitted: auto,
    score: g.score,
    maxScore: g.maxScore,
  });
  // Loyalty: passing an assessment earns points once per assessment (not per attempt).
  const passBps = await repo.passBps(tx, t.assessmentId);
  if (passBps !== null && g.maxScore > 0 && (g.score * 10_000) / g.maxScore >= passBps)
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
  let n = 0;
  for (const id of await repo.expiredOpenAttemptIds(db, now))
    if (await db.transaction((tx) => finalize(tx, id, true, now))) n++;
  return n;
}

/** Results with explanations; correct answers only when the assessment's policy allows (show_answers). */
export async function getAttemptResult(db: Db, actor: Actor | null, attemptId: string, now = new Date()) {
  const t = await loadOwnAttempt(db, actor, attemptId);
  if (!t.submittedAt) throw new AssessmentError("not_open");
  const a = await loadAssessment(db, t.assessmentId);
  const reveal =
    a.showAnswers === "after_submit" || (a.showAnswers === "after_close" && Boolean(a.closesAt && a.closesAt <= now));
  const qs = await repo.questionsByIds(db, t.questionOrder);
  const g = gradeAttempt(
    qs.map((q) => ({ id: q.id, type: q.type as QuestionType, answer: q.answer, points: q.points })),
    t.responses,
  );
  const score = t.score ?? g.score;
  const maxScore = t.maxScore ?? g.maxScore;
  return {
    score,
    maxScore,
    passed: maxScore > 0 && (score * 10_000) / maxScore >= a.passBps,
    autoSubmitted: t.autoSubmitted,
    questions: assessmentsMapper.toResultQuestions(t, qs, g, reveal),
  };
}

/** Published assessments of a course for an enrolled student, with their attempt summary. */
export async function listCourseAssessments(db: Db, actor: Actor | null, courseId: string) {
  if (!actor) throw new ForbiddenError("self");
  const out = [];
  for (const a of await repo.publishedOfCourse(db, courseId)) {
    try {
      await assertStudentAccess(db, actor, a);
    } catch {
      continue;
    }
    const [mine, sub] = await Promise.all([repo.attemptsOf(db, a.id, actor.id), repo.submissionOf(db, a.id, actor.id)]);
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
      const f = await repo.findFile(tx, data.fileId);
      if (!f || f.ownerId !== student.id || f.purpose !== "submission" || !f.uploaded)
        throw new CourseRuleError("invalid_reference");
    }
    const existing = await repo.submissionOf(tx, a.id, student.id);
    if (existing?.gradedAt) throw new AssessmentError("already_graded");
    const values = { fileId: data.fileId ?? null, text: data.text ?? null, submittedAt: now };
    const row = existing
      ? await repo.updateSubmission(tx, existing.id, values)
      : await repo.insertSubmission(tx, { ...values, assessmentId: a.id, userId: student.id });
    await auditRepository.insert(tx, {
      actorId: student.id,
      action: "submission.submit",
      entity: "submissions",
      entityId: row.id,
      after: { assessmentId },
    });
    return row;
  });
}

export async function gradeSubmission(db: Db, actor: Actor | null, submissionId: string, input: unknown) {
  const data = gradeInput.parse(input);
  return db.transaction(async (tx) => {
    const s = await repo.findSubmission(tx, submissionId);
    if (!s) throw new CourseRuleError("not_found");
    const a = await loadAssessment(tx, s.assessmentId);
    const grader = await assertCanGrade(tx, actor, a.courseId);
    if (a.maxScore !== null && data.score > a.maxScore) throw new CourseRuleError("invalid_reference");
    await repo.updateSubmission(tx, submissionId, {
      score: data.score,
      feedback: data.feedback,
      gradedBy: grader.id,
      gradedAt: new Date(),
    });
    await auditRepository.insert(tx, {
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
  const courseIds = can(actor, "courses.manage_any") ? null : await repo.staffCourseIds(db, actor.id);
  if (courseIds && !courseIds.length) return [];
  return repo.toGrade(db, courseIds);
}

/** Signed (10 min) URL of a submission's file: the student who submitted it, or the course's staff/admins. Audited. */
export async function getSubmissionFileUrl(db: Db, actor: Actor | null, submissionId: string) {
  if (!actor) throw new ForbiddenError("self");
  const s = await repo.findSubmission(db, submissionId);
  if (!s?.fileId) throw new CourseRuleError("not_found");
  if (s.userId !== actor.id) {
    const a = await loadAssessment(db, s.assessmentId);
    await assertCanGrade(db, actor, a.courseId);
  }
  const file = (await repo.findFile(db, s.fileId))!;
  await auditRepository.insert(db, {
    actorId: actor.id,
    action: "submission.file_view",
    entity: "submissions",
    entityId: submissionId,
  });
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
  const [course, questionCount, attemptRows, sub] = await Promise.all([
    repo.courseSummary(db, a.courseId),
    repo.countQuestions(db, a.id),
    repo.attemptsOf(db, a.id, viewer.id),
    repo.submissionWithFileName(db, a.id, viewer.id),
  ]);
  const mine = attemptRows.map((t) => ({
    id: t.id,
    startedAt: t.startedAt,
    deadlineAt: t.deadlineAt,
    submittedAt: t.submittedAt,
    score: t.score,
    maxScore: t.maxScore,
  }));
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
  const out = [];
  for (const a of await repo.allOfCourse(db, courseId)) {
    const [questionCount, ungraded] = await Promise.all([repo.countQuestions(db, a.id), repo.countUngraded(db, a.id)]);
    out.push({ ...a, questionCount, ungraded });
  }
  return out;
}

/* ───────────── Essay question grading ───────────── */

export type EssayGradeItemDto = {
  attemptId: string;
  questionId: string;
  questionPromptEn: string;
  questionPromptAr: string;
  maxPoints: number;
  studentName: string;
  studentEmail: string;
  submittedAt: Date;
  text: string;
  imageFileId: string | null;
  imageName: string | null;
  gradedScore: number | null;
  feedback: string;
};

export async function listEssayResponsesForAssessment(
  db: Db,
  actor: Actor | null,
  assessmentId: string,
): Promise<EssayGradeItemDto[]> {
  const a = await loadAssessment(db, assessmentId);
  await assertCanGrade(db, actor, a.courseId);

  const qs = await repo.questionsOf(db, assessmentId);
  const essayQs = qs.filter((q) => q.type === "essay");
  if (essayQs.length === 0) return [];

  const submitted = await repo.submittedAttemptsForAssessment(db, assessmentId);
  const out: EssayGradeItemDto[] = [];

  for (const row of submitted) {
    const responses = (row.attempt.responses ?? {}) as Record<string, unknown>;
    const manualGrades = (row.attempt.manualGrades ?? {}) as Record<string, { score: number; feedback?: string }>;
    for (const q of essayQs) {
      const resp = responses[q.id];
      if (!resp || typeof resp !== "object") continue;
      const r = resp as { text?: string; imageFileId?: string; imageName?: string };
      if (!r.text?.trim() && !r.imageFileId) continue;
      const existing = manualGrades[q.id];
      out.push({
        attemptId: row.attempt.id,
        questionId: q.id,
        questionPromptEn: q.promptEn,
        questionPromptAr: q.promptAr,
        maxPoints: q.points,
        studentName: row.studentName,
        studentEmail: row.studentEmail,
        submittedAt: row.attempt.submittedAt!,
        text: r.text ?? "",
        imageFileId: r.imageFileId ?? null,
        imageName: r.imageName ?? null,
        gradedScore: existing ? existing.score : null,
        feedback: existing?.feedback ?? "",
      });
    }
  }
  return out;
}

export async function gradeEssayResponse(
  db: Db,
  actor: Actor | null,
  attemptId: string,
  questionId: string,
  input: unknown,
) {
  const data = gradeInput.parse(input);
  const attempt = await repo.findAttempt(db, attemptId);
  if (!attempt || !attempt.submittedAt) throw new CourseRuleError("not_found");
  const a = await loadAssessment(db, attempt.assessmentId);
  const grader = await assertCanGrade(db, actor, a.courseId);

  const qs = await repo.questionsOf(db, a.id);
  const targetQ = qs.find((q) => q.id === questionId && q.type === "essay");
  if (!targetQ) throw new CourseRuleError("not_found");
  if (data.score > targetQ.points) throw new CourseRuleError("invalid_reference");

  return db.transaction(async (tx) => {
    const locked = await repo.findAttemptForUpdate(tx, attemptId);
    if (!locked) throw new CourseRuleError("not_found");
    const nextManual = {
      ...((locked.manualGrades ?? {}) as Record<string, { score: number; feedback?: string }>),
      [questionId]: { score: data.score, feedback: data.feedback },
    };

    const g = gradeAttempt(
      qs.map((q) => ({ id: q.id, type: q.type as QuestionType, answer: q.answer, points: q.points })),
      locked.responses,
    );
    const manualTotal = Object.values(nextManual).reduce((sum, item) => sum + (item.score ?? 0), 0);
    const totalScore = g.score + manualTotal;

    await repo.updateAttempt(tx, attemptId, {
      manualGrades: nextManual,
      score: totalScore,
      maxScore: g.maxScore,
    });

    await auditRepository.insert(tx, {
      actorId: grader.id,
      action: "attempt.grade_essay",
      entity: "attempts",
      entityId: attemptId,
      after: { questionId, score: data.score, totalScore },
    });

    return { score: data.score, totalScore, maxScore: g.maxScore };
  });
}

export async function getAttemptEssayFileUrl(db: Db, actor: Actor | null, attemptId: string, fileId: string) {
  if (!actor) throw new ForbiddenError("self");
  const attempt = await repo.findAttempt(db, attemptId);
  if (!attempt) throw new CourseRuleError("not_found");
  const a = await loadAssessment(db, attempt.assessmentId);
  if (attempt.userId !== actor.id) {
    await assertCanGrade(db, actor, a.courseId);
  }
  const responses = (attempt.responses ?? {}) as Record<string, unknown>;
  const referenced = Object.values(responses).some(
    (v) => v && typeof v === "object" && (v as { imageFileId?: string }).imageFileId === fileId,
  );
  if (!referenced) throw new ForbiddenError("self");
  const file = await repo.findFile(db, fileId);
  if (!file) throw new CourseRuleError("not_found");
  return signedFileUrl(file, null, { download: false });
}
