import type { Db } from "@/server/db/client";
import { assertCan, can, ForbiddenError, type Actor } from "@/server/common/permissions";
import {
  courseInputSchema,
  courseStatusFilter,
  lessonInput,
  lessonLayoutInput,
  orderedIdsInput,
  reviewNoteInput,
  staffInput,
  submitNoteInput,
  unitInput,
  type CourseData,
} from "@/server/modules/catalog/dto/courses.dto";
import { coursesMapper } from "@/server/modules/catalog/mapper/courses.mapper";
import { auditRepository } from "@/server/common/audit.repository";
import { coursesRepository as repo, type CourseRow } from "@/server/modules/catalog/repository/courses.repository";
import type { Executor, Tx } from "@/server/common/executor";
import { onLessonAdded } from "@/server/modules/notifications/service/notify-events.service";

export { courseInputSchema, type CourseInput } from "@/server/modules/catalog/dto/courses.dto";

/* ───────────── Errors ───────────── */

/** A rule about the course's state was broken (e.g. editing while in review). `code` goes to the UI. */
export class CourseRuleError extends Error {
  constructor(
    public readonly code:
      | "not_found"
      | "not_editable"
      | "wrong_status"
      | "empty_course"
      | "slug_taken"
      | "invalid_reference"
      | "invalid_order"
      | "not_a_teacher"
      | "shares_over_100",
  ) {
    super(code);
    this.name = "CourseRuleError";
  }
}

/* ───────────── Access helpers ───────────── */

const audit = (tx: Tx, actor: Actor, action: string, entityId: string, before: unknown, after: unknown) =>
  auditRepository.insert(tx, { actorId: actor.id, action, entity: "courses", entityId, before, after });

async function loadCourse(db: Executor, courseId: string): Promise<CourseRow> {
  const course = await repo.findById(db, courseId);
  if (!course) throw new CourseRuleError("not_found");
  return course;
}

/**
 * Admins edit any course at any time. A course's teacher edits it only while it's a draft
 * (submitting freezes it for review; published-content edits arrive with revisions in S4).
 */
async function assertCanEdit(db: Executor, actor: Actor | null, course: CourseRow): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if ((await repo.staffRole(db, course.id, actor.id)) !== "teacher") throw new ForbiddenError("courses.manage_any");
  if (course.status !== "draft") throw new CourseRuleError("not_editable");
  return actor;
}

/** Who may see a course's full structure in the dashboard: its staff and admins. */
async function assertCanView(db: Executor, actor: Actor | null, courseId: string): Promise<Actor> {
  if (!actor) throw new ForbiddenError("self");
  if (can(actor, "courses.manage_any")) return actor;
  if (!(await repo.staffRole(db, courseId, actor.id))) throw new ForbiddenError("courses.manage_any");
  return actor;
}

async function checkReferences(tx: Tx, data: CourseData) {
  if (data.universityId) {
    if (!(await repo.universityExists(tx, data.universityId))) throw new CourseRuleError("invalid_reference");
    if (
      data.branchIds.length &&
      (await repo.countBranchesOf(tx, data.universityId, data.branchIds)) !== new Set(data.branchIds).size
    )
      throw new CourseRuleError("invalid_reference");
  }
  if (data.trackId && !(await repo.trackExists(tx, data.trackId))) throw new CourseRuleError("invalid_reference");
}

async function assertSlugFree(tx: Tx, slug: string, exceptId?: string) {
  const id = await repo.idBySlug(tx, slug);
  if (id && id !== exceptId) throw new CourseRuleError("slug_taken");
}

/* ───────────── Courses ───────────── */

/** New draft. A teacher who creates a course becomes its teacher (revenue share is set later by the owner). */
export async function createCourse(db: Db, actor: Actor | null, input: unknown) {
  assertCan(actor, "courses.create");
  const data = courseInputSchema.parse(input);
  return db.transaction(async (tx) => {
    await assertSlugFree(tx, data.slug);
    await checkReferences(tx, data);
    const course = await repo.insert(tx, { ...coursesMapper.toColumns(data), status: "draft", createdBy: actor.id });
    await repo.replaceBranches(tx, course.id, data.branchIds);
    if (actor.roles.includes("teacher"))
      await repo.upsertStaff(tx, { courseId: course.id, userId: actor.id, role: "teacher" });
    await audit(tx, actor, "course.create", course.id, null, course);
    return course;
  });
}

export async function updateCourse(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  const data = courseInputSchema.parse(input);
  return db.transaction(async (tx) => {
    const before = await loadCourse(tx, courseId);
    const editor = await assertCanEdit(tx, actor, before);
    await assertSlugFree(tx, data.slug, courseId);
    await checkReferences(tx, data);
    const course = await repo.update(tx, courseId, coursesMapper.toColumns(data));
    await repo.replaceBranches(tx, courseId, data.branchIds);
    await audit(tx, editor, "course.update", courseId, before, course);
    return course;
  });
}

/* ───────────── Staff ───────────── */

export async function setCourseStaff(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  assertCan(actor, "courses.manage_any");
  const data = staffInput.parse(input);
  if (data.revenueShareBps > 0 || data.role === "teacher") assertCan(actor, "courses.set_revenue_share");
  return db.transaction(async (tx) => {
    await loadCourse(tx, courseId);
    // Course teachers must hold the platform-level teacher role.
    if (data.role === "teacher" && !(await repo.hasTeacherRole(tx, data.userId)))
      throw new CourseRuleError("not_a_teacher");
    const share = data.role === "assistant" ? 0 : data.revenueShareBps;
    // All teachers of a course together can't take more than 100% of what it earns.
    const others = (await repo.staffOf(tx, courseId))
      .filter((s) => s.userId !== data.userId && s.role === "teacher")
      .reduce((sum, s) => sum + s.revenueShareBps, 0);
    if (others + share > 10_000) throw new CourseRuleError("shares_over_100");
    const before = await repo.findStaff(tx, courseId, data.userId);
    await repo.upsertStaff(tx, { courseId, userId: data.userId, role: data.role, revenueShareBps: share });
    await audit(tx, actor, "course.staff.set", courseId, before, { ...data, revenueShareBps: share });
  });
}

export async function removeCourseStaff(db: Db, actor: Actor | null, courseId: string, userId: string) {
  assertCan(actor, "courses.manage_any");
  await db.transaction(async (tx) => {
    const removed = await repo.deleteStaff(tx, courseId, userId);
    await audit(tx, actor, "course.staff.remove", courseId, removed, null);
  });
}

/* ───────────── Units & lessons ───────────── */

export async function addUnit(db: Db, actor: Actor | null, courseId: string, input: unknown) {
  const data = unitInput.parse(input);
  return db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    const unit = await repo.insertUnit(tx, {
      courseId,
      position: (await repo.lastUnitPosition(tx, courseId)) + 1,
      ...data,
    });
    await audit(tx, editor, "course.unit.add", courseId, null, unit);
    return unit;
  });
}

async function unitWithCourse(tx: Executor, unitId: string) {
  const unit = await repo.findUnit(tx, unitId);
  if (!unit) throw new CourseRuleError("not_found");
  return { unit, course: await loadCourse(tx, unit.courseId) };
}

export async function updateUnit(db: Db, actor: Actor | null, unitId: string, input: unknown) {
  const data = unitInput.parse(input);
  return db.transaction(async (tx) => {
    const { unit, course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    const row = await repo.updateUnit(tx, unitId, data);
    await audit(tx, editor, "course.unit.update", course.id, unit, row);
    return row;
  });
}

/** Deletes a unit and its lessons. Not allowed on a published course (students may be in it). */
export async function deleteUnit(db: Db, actor: Actor | null, unitId: string) {
  await db.transaction(async (tx) => {
    const { unit, course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    if (course.status === "published") throw new CourseRuleError("not_editable");
    await repo.deleteUnit(tx, unitId);
    await audit(tx, editor, "course.unit.delete", course.id, unit, null);
  });
}

/** `orderedIds` must be exactly the course's unit ids, in the new order. */
export async function reorderUnits(db: Db, actor: Actor | null, courseId: string, orderedIds: unknown) {
  const ids = orderedIdsInput.parse(orderedIds);
  await db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    if (!sameSet(await repo.unitIdsOf(tx, courseId), ids)) throw new CourseRuleError("invalid_order");
    for (const [position, id] of ids.entries()) await repo.updateUnit(tx, id, { position });
    await audit(tx, editor, "course.unit.reorder", courseId, null, ids);
  });
}

export async function addLesson(db: Db, actor: Actor | null, unitId: string, input: unknown) {
  const data = lessonInput.parse(input);
  return db.transaction(async (tx) => {
    const { course } = await unitWithCourse(tx, unitId);
    const editor = await assertCanEdit(tx, actor, course);
    await assertLessonSlugFree(tx, course.id, data.slug);
    const lesson = await repo.insertLesson(tx, {
      unitId,
      position: (await repo.lastLessonPosition(tx, unitId)) + 1,
      ...data,
    });
    await audit(tx, editor, "course.lesson.add", course.id, null, lesson);
    await onLessonAdded(tx, course, lesson);
    return lesson;
  });
}

async function lessonWithCourse(tx: Executor, lessonId: string) {
  const lesson = await repo.findLesson(tx, lessonId);
  if (!lesson) throw new CourseRuleError("not_found");
  const { course } = await unitWithCourse(tx, lesson.unitId);
  return { lesson, course };
}

async function assertLessonSlugFree(tx: Tx, courseId: string, slug: string, exceptId?: string) {
  if ((await repo.lessonIdsWithSlug(tx, courseId, slug)).some((id) => id !== exceptId))
    throw new CourseRuleError("slug_taken");
}

export async function updateLesson(db: Db, actor: Actor | null, lessonId: string, input: unknown) {
  const data = lessonInput.parse(input);
  return db.transaction(async (tx) => {
    const { lesson, course } = await lessonWithCourse(tx, lessonId);
    const editor = await assertCanEdit(tx, actor, course);
    await assertLessonSlugFree(tx, course.id, data.slug, lessonId);
    const row = await repo.updateLesson(tx, lessonId, data);
    await audit(tx, editor, "course.lesson.update", course.id, lesson, row);
    return row;
  });
}

export async function deleteLesson(db: Db, actor: Actor | null, lessonId: string) {
  await db.transaction(async (tx) => {
    const { lesson, course } = await lessonWithCourse(tx, lessonId);
    const editor = await assertCanEdit(tx, actor, course);
    if (course.status === "published") throw new CourseRuleError("not_editable");
    await repo.deleteLesson(tx, lessonId);
    await audit(tx, editor, "course.lesson.delete", course.id, lesson, null);
  });
}

/** Moves lessons within or between units of the same course. `layout` = every unit with its lesson ids in order. */
export async function arrangeLessons(db: Db, actor: Actor | null, courseId: string, layout: unknown) {
  const data = lessonLayoutInput.parse(layout);
  await db.transaction(async (tx) => {
    const editor = await assertCanEdit(tx, actor, await loadCourse(tx, courseId));
    const unitIds = await repo.unitIdsOf(tx, courseId);
    const lessonIds = await repo.lessonIdsOfUnits(tx, unitIds);
    if (
      !sameSet(
        unitIds,
        data.map((d) => d.unitId),
      ) ||
      !sameSet(
        lessonIds,
        data.flatMap((d) => d.lessonIds),
      )
    )
      throw new CourseRuleError("invalid_order");
    for (const { unitId, lessonIds: ids } of data)
      for (const [position, id] of ids.entries()) await repo.updateLesson(tx, id, { unitId, position });
    await audit(tx, editor, "course.lesson.arrange", courseId, null, data);
  });
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && new Set(b).size === b.length && a.every((x) => b.includes(x));
}

/* ───────────── Review & publishing ───────────── */

export async function submitForReview(db: Db, actor: Actor | null, courseId: string, note?: unknown) {
  const message = submitNoteInput.parse(note || undefined);
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    if (course.status !== "draft") throw new CourseRuleError("wrong_status");
    const editor = await assertCanEdit(tx, actor, course);
    if ((await repo.countLessons(tx, courseId)) === 0) throw new CourseRuleError("empty_course");
    await repo.update(tx, courseId, { status: "in_review" });
    await repo.insertReviewRequest(tx, { courseId, submittedBy: editor.id, note: message ?? null });
    await audit(tx, editor, "course.submit", courseId, { status: course.status }, { status: "in_review" });
  });
}

/** Approve publishes the course; requesting changes sends it back to draft with a note for the teacher. */
export async function decideReview(
  db: Db,
  actor: Actor | null,
  courseId: string,
  decision: "approved" | "changes_requested",
  note?: unknown,
) {
  assertCan(actor, "courses.manage_any");
  const message = reviewNoteInput.parse(note || undefined);
  if (decision !== "approved" && decision !== "changes_requested") throw new CourseRuleError("wrong_status");
  if (decision === "changes_requested" && !message) throw new CourseRuleError("wrong_status");
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    if (course.status !== "in_review") throw new CourseRuleError("wrong_status");
    const request = await repo.latestReviewRequest(tx, courseId);
    if (request)
      await repo.updateReviewRequest(tx, request.id, {
        decidedBy: actor.id,
        decidedAt: new Date(),
        decision,
        decisionNote: message ?? null,
      });
    const status = decision === "approved" ? "published" : "draft";
    await repo.update(tx, courseId, {
      status,
      publishedAt: status === "published" ? (course.publishedAt ?? new Date()) : course.publishedAt,
    });
    await audit(tx, actor, `course.review.${decision}`, courseId, { status: course.status }, { status, note: message });
  });
}

/** Admin status moves outside the review flow: archive a published course, or bring an archived one back to draft. */
export async function setCourseStatus(db: Db, actor: Actor | null, courseId: string, status: "archived" | "draft") {
  assertCan(actor, "courses.manage_any");
  await db.transaction(async (tx) => {
    const course = await loadCourse(tx, courseId);
    const allowed =
      (status === "archived" && course.status !== "archived") || (status === "draft" && course.status === "archived");
    if (!allowed) throw new CourseRuleError("wrong_status");
    await repo.update(tx, courseId, { status });
    await audit(tx, actor, `course.status.${status}`, courseId, { status: course.status }, { status });
  });
}

/* ───────────── Dashboard reads ───────────── */

/** Courses where the actor is staff (teacher dashboard), or all courses for admins. */
export async function listManagedCourses(db: Db, actor: Actor | null, filter: { status?: string } = {}) {
  if (!actor) throw new ForbiddenError("self");
  const status = courseStatusFilter.parse(filter.status || undefined);
  if (can(actor, "courses.manage_any")) return repo.managed(db, { status });
  const ids = await repo.courseIdsOfStaff(db, actor.id);
  if (!ids.length) return [];
  return repo.managed(db, { status, ids });
}

/** Full structure for the editor (staff and admins), including drafts. */
export async function getCourseForEditor(db: Db, actor: Actor | null, courseId: string) {
  const viewer = await assertCanView(db, actor, courseId);
  const course = await loadCourse(db, courseId);
  const [courseUnits, staff, branchIds, reviews] = await Promise.all([
    repo.unitsOf(db, courseId),
    repo.staffOf(db, courseId),
    repo.branchIdsOf(db, courseId),
    repo.reviewRequestsOf(db, courseId),
  ]);
  const lessons = await repo.lessonOutline(
    db,
    courseUnits.map((u) => u.id),
  );
  const canEdit =
    can(viewer, "courses.manage_any") ||
    (course.status === "draft" && staff.some((s) => s.userId === viewer.id && s.role === "teacher"));
  return {
    course,
    branchIds,
    staff: coursesMapper.toStaff(staff, can(viewer, "courses.set_revenue_share")),
    units: coursesMapper.toUnits(courseUnits, lessons),
    reviews,
    canEdit,
  };
}

/** Courses waiting for review, oldest first (admin queue). */
export async function listReviewQueue(db: Db, actor: Actor | null) {
  assertCan(actor, "courses.manage_any");
  return repo.reviewQueue(db);
}
